import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { haversineKm } from "./geo";
import { hashPhone, localStore } from "./local-store";
import { maskPhone } from "./templates";
import {
  AuditEvent,
  ConsentRecord,
  Driver,
  DriverRequest,
  FindLoadResult,
  Hub,
  Load,
  LoadStatus,
  Match,
  Message,
  OpsMatchRow,
  Trader,
} from "./types";

let cachedSupabase: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

function useSupabase(): boolean {
  if (isSupabaseConfigured()) return true;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") {
    throw new Error(
      "Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are required in production."
    );
  }
  return false;
}

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured");
  }
  if (!cachedSupabase) {
    cachedSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );
  }
  return cachedSupabase;
}

export const dbRepo = {
  mode(): "supabase" | "local" {
    return isSupabaseConfigured() ? "supabase" : "local";
  },

  async getHubs(): Promise<Hub[]> {
    if (!useSupabase()) return localStore.getHubs();
    const { data, error } = await getSupabaseClient().from("hubs").select("*").order("code");
    if (error) throw error;
    return (data ?? []) as Hub[];
  },

  async listDrivers(): Promise<Driver[]> {
    if (!useSupabase()) return localStore.listDrivers();
    const { data, error } = await getSupabaseClient().from("drivers").select("*").order("created_at");
    if (error) throw error;
    return (data ?? []) as Driver[];
  },

  async getDriverByPhone(phone: string): Promise<Driver | null> {
    if (!useSupabase()) return localStore.getDriverByPhone(phone);
    const { data, error } = await getSupabaseClient().from("drivers").select("*").eq("phone", phone).maybeSingle();
    if (error) throw error;
    return (data as Driver | null) ?? null;
  },

  async getDriverById(id: string): Promise<Driver | null> {
    if (!useSupabase()) return localStore.getDriverById(id);
    const { data, error } = await getSupabaseClient().from("drivers").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as Driver | null) ?? null;
  },

  async findOrCreateDriver(phone: string, assistedBy?: string | null): Promise<{ driver: Driver; isNew: boolean }> {
    if (!useSupabase()) return localStore.findOrCreateDriver(phone, assistedBy);
    const sb = getSupabaseClient();
    const existing = await this.getDriverByPhone(phone);
    if (existing) {
      if (assistedBy && !existing.assisted_by) {
        const { data } = await sb.from("drivers").update({ assisted_by: assistedBy }).eq("id", existing.id).select("*").single();
        if (data) return { driver: data as Driver, isNew: false };
      }
      return { driver: existing, isNew: false };
    }
    const { data, error } = await sb
      .from("drivers")
      .insert({
        phone,
        name: `Driver ${maskPhone(phone)}`,
        vehicle_status: "unverified",
        language: "or",
        assisted_by: assistedBy ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return { driver: data as Driver, isNew: true };
  },

  async updateDriver(id: string, patch: Partial<Driver>): Promise<Driver | null> {
    if (!useSupabase()) return localStore.updateDriver(id, patch);
    const { data, error } = await getSupabaseClient().from("drivers").update(patch).eq("id", id).select("*").maybeSingle();
    if (error) throw error;
    return (data as Driver | null) ?? null;
  },

  async logConsent(phone: string, purpose: string, channel: "ivr" | "sms" | "assisted"): Promise<ConsentRecord> {
    if (!useSupabase()) return localStore.logConsent(phone, purpose, channel);
    const { data, error } = await getSupabaseClient()
      .from("consents")
      .insert({
        phone_hash: hashPhone(phone),
        purpose,
        channel,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data as ConsentRecord;
  },

  async hasActiveConsent(phone: string): Promise<boolean> {
    if (!useSupabase()) return localStore.hasActiveConsent(phone);
    const { data, error } = await getSupabaseClient()
      .from("consents")
      .select("withdrawn_at, granted_at")
      .eq("phone_hash", hashPhone(phone))
      .order("granted_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return Boolean(data && data.withdrawn_at === null);
  },

  async withdrawConsent(phone: string): Promise<{ cancelledMatchIds: string[] }> {
    if (!useSupabase()) return localStore.withdrawConsent(phone);
    const sb = getSupabaseClient();
    const h = hashPhone(phone);
    await sb.from("consents").update({ withdrawn_at: new Date().toISOString() }).eq("phone_hash", h).is("withdrawn_at", null);

    const driver = await this.getDriverByPhone(phone);
    const cancelledMatchIds: string[] = [];
    if (driver) {
      const { data: openMatches } = await sb
        .from("matches")
        .select("id, load_id, status")
        .eq("driver_id", driver.id)
        .in("status", ["offered", "pending_approval", "accepted", "contacts_revealed"]);
      for (const m of openMatches ?? []) {
        cancelledMatchIds.push(m.id);
        await sb.from("matches").update({ status: "cancelled" }).eq("id", m.id);
        await sb.from("loads").update({ status: "open" }).eq("id", m.load_id).in("status", ["matched", "assigned"]);
      }
      await sb.from("driver_requests").delete().eq("driver_id", driver.id);
      await sb.from("drivers").delete().eq("id", driver.id);
    }
    return { cancelledMatchIds };
  },

  async createDriverRequest(input: Omit<DriverRequest, "id" | "created_at">): Promise<DriverRequest> {
    if (!useSupabase()) return localStore.createDriverRequest(input);
    const { data, error } = await getSupabaseClient().from("driver_requests").insert(input).select("*").single();
    if (error) throw error;
    return data as DriverRequest;
  },

  async updateDriverRequest(id: string, patch: Partial<DriverRequest>): Promise<DriverRequest | null> {
    if (!useSupabase()) return localStore.updateDriverRequest(id, patch);
    const { data, error } = await getSupabaseClient().from("driver_requests").update(patch).eq("id", id).select("*").maybeSingle();
    if (error) throw error;
    return (data as DriverRequest | null) ?? null;
  },

  async getLatestRequestForDriver(driverId: string): Promise<DriverRequest | null> {
    if (!useSupabase()) return localStore.getLatestRequestForDriver(driverId);
    const { data, error } = await getSupabaseClient()
      .from("driver_requests")
      .select("*")
      .eq("driver_id", driverId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as DriverRequest | null) ?? null;
  },

  async getWaitingRequests(withinHours = 2): Promise<DriverRequest[]> {
    if (!useSupabase()) return localStore.getWaitingRequests(withinHours);
    const cutoff = new Date(Date.now() - withinHours * 3_600_000).toISOString();
    const { data, error } = await getSupabaseClient()
      .from("driver_requests")
      .select("*")
      .eq("status", "waiting")
      .not("origin_hub", "is", null)
      .not("dest_hub", "is", null)
      .gte("created_at", cutoff);
    if (error) throw error;
    return (data ?? []) as DriverRequest[];
  },

  async getNeedsHelpRequests(): Promise<Array<{ request: DriverRequest; driver: Driver | null }>> {
    if (!useSupabase()) return localStore.getNeedsHelpRequests();
    const { data, error } = await getSupabaseClient()
      .from("driver_requests")
      .select("*, drivers(*)")
      .eq("status", "needs_help")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row: Record<string, unknown>) => ({
      request: row as unknown as DriverRequest,
      driver: (row.drivers as Driver | null) ?? null,
    }));
  },

  async findLoads(originCode: string, destCode: string, radiusKm = 30): Promise<FindLoadResult[]> {
    if (!useSupabase()) return localStore.findLoads(originCode, destCode, radiusKm);
    const { data, error } = await getSupabaseClient().rpc("find_loads", {
      p_origin: originCode,
      p_dest: destCode,
      p_radius: radiusKm,
    });
    if (!error && data) {
      return data as FindLoadResult[];
    }
    // Fallback JS Haversine if RPC isn't installed yet
    const hubs = await this.getHubs();
    const hubMap = new Map(hubs.map((h) => [h.code, h]));
    const o = hubMap.get(originCode);
    const d = hubMap.get(destCode);
    if (!o || !d) return [];
    const openLoads = await this.listOpenLoads();
    return openLoads
      .map((l) => {
        const ph = hubMap.get(l.pickup_hub);
        const dh = hubMap.get(l.drop_hub);
        if (!ph || !dh) return null;
        const pickup_km = haversineKm(o.lat, o.lng, ph.lat, ph.lng);
        const drop_km = haversineKm(d.lat, d.lng, dh.lat, dh.lng);
        if (pickup_km > radiusKm || drop_km > radiusKm) return null;
        return { load_id: l.id, pickup_km, drop_km, score_km: pickup_km + drop_km };
      })
      .filter((x): x is FindLoadResult => x !== null)
      .sort((a, b) => a.score_km - b.score_km)
      .slice(0, 3);
  },

  async findOrCreateTrader(phone: string, name?: string | null, assistedBy?: string | null): Promise<Trader> {
    if (!useSupabase()) return localStore.findOrCreateTrader(phone, name, assistedBy);
    const sb = getSupabaseClient();
    const { data: existing } = await sb.from("traders").select("*").eq("phone", phone).limit(1).maybeSingle();
    if (existing) {
      const updates: Partial<Trader> = {};
      if (name) updates.name = name;
      if (assistedBy) updates.assisted_by = assistedBy;
      if (Object.keys(updates).length > 0) {
        const { data } = await sb.from("traders").update(updates).eq("id", existing.id).select("*").single();
        if (data) return data as Trader;
      }
      return existing as Trader;
    }
    const { data, error } = await sb
      .from("traders")
      .insert({ phone, name: name ?? `Trader ${maskPhone(phone)}`, assisted_by: assistedBy ?? null })
      .select("*")
      .single();
    if (error) throw error;
    return data as Trader;
  },

  async createLoad(input: Omit<Load, "id" | "short_id" | "created_at">): Promise<Load> {
    if (!useSupabase()) return localStore.createLoad(input);
    const { data, error } = await getSupabaseClient().from("loads").insert(input).select("*").single();
    if (error) throw error;
    return data as Load;
  },

  async getLoadById(id: string): Promise<Load | null> {
    if (!useSupabase()) return localStore.getLoadById(id);
    const { data, error } = await getSupabaseClient().from("loads").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as Load | null) ?? null;
  },

  async getLoadByShortId(shortId: number): Promise<Load | null> {
    if (!useSupabase()) return localStore.getLoadByShortId(shortId);
    const { data, error } = await getSupabaseClient().from("loads").select("*").eq("short_id", shortId).maybeSingle();
    if (error) throw error;
    return (data as Load | null) ?? null;
  },

  async getTraderById(id: string): Promise<Trader | null> {
    if (!useSupabase()) return localStore.getTraderById(id);
    const { data, error } = await getSupabaseClient().from("traders").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as Trader | null) ?? null;
  },

  async updateLoadStatus(id: string, status: LoadStatus): Promise<Load | null> {
    if (!useSupabase()) return localStore.updateLoadStatus(id, status);
    const { data, error } = await getSupabaseClient().from("loads").update({ status }).eq("id", id).select("*").maybeSingle();
    if (error) throw error;
    return (data as Load | null) ?? null;
  },

  async createMatch(input: Omit<Match, "id" | "short_id" | "offered_at">): Promise<Match> {
    if (!useSupabase()) return localStore.createMatch(input);
    const { data, error } = await getSupabaseClient().from("matches").insert(input).select("*").single();
    if (error) throw error;
    return data as Match;
  },

  async getMatchById(id: string): Promise<Match | null> {
    if (!useSupabase()) return localStore.getMatchById(id);
    const { data, error } = await getSupabaseClient().from("matches").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return (data as Match | null) ?? null;
  },

  async getMatchByShortId(shortId: number): Promise<Match | null> {
    if (!useSupabase()) return localStore.getMatchByShortId(shortId);
    const { data, error } = await getSupabaseClient().from("matches").select("*").eq("short_id", shortId).maybeSingle();
    if (error) throw error;
    return (data as Match | null) ?? null;
  },

  async getMatchesForDriver(driverId: string): Promise<Match[]> {
    if (!useSupabase()) return localStore.getMatchesForDriver(driverId);
    const { data, error } = await getSupabaseClient()
      .from("matches")
      .select("*")
      .eq("driver_id", driverId)
      .order("offered_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Match[];
  },

  async getMatchesForLoad(loadId: string): Promise<Match[]> {
    if (!useSupabase()) return localStore.getMatchesForLoad(loadId);
    const { data, error } = await getSupabaseClient().from("matches").select("*").eq("load_id", loadId);
    if (error) throw error;
    return (data ?? []) as Match[];
  },

  async acceptMatchAtomic(matchId: string, loadId: string): Promise<boolean> {
    if (!useSupabase()) return localStore.acceptMatchAtomic(matchId, loadId);
    const sb = getSupabaseClient();
    const { data: rpcOk, error } = await sb.rpc("accept_match", {
      p_match_id: matchId,
      p_load_id: loadId,
    });
    if (!error) return Boolean(rpcOk);

    // Fallback conditional update sequence
    const { data: loadRow } = await sb
      .from("loads")
      .update({ status: "matched" })
      .eq("id", loadId)
      .eq("status", "open")
      .select("id")
      .maybeSingle();
    if (!loadRow) return false;

    const { data: matchRow } = await sb
      .from("matches")
      .update({ status: "accepted", responded_at: new Date().toISOString() })
      .eq("id", matchId)
      .eq("status", "offered")
      .select("id")
      .maybeSingle();

    if (!matchRow) {
      await sb.from("loads").update({ status: "open" }).eq("id", loadId).eq("status", "matched");
      return false;
    }
    return true;
  },

  async updateMatch(id: string, patch: Partial<Match>): Promise<Match | null> {
    if (!useSupabase()) return localStore.updateMatch(id, patch);
    const { data, error } = await getSupabaseClient().from("matches").update(patch).eq("id", id).select("*").maybeSingle();
    if (error) throw error;
    return (data as Match | null) ?? null;
  },

  async getStaleOfferedMatches(maxAgeMinutes = 30): Promise<Match[]> {
    if (!useSupabase()) return localStore.getStaleOfferedMatches(maxAgeMinutes);
    const cutoff = new Date(Date.now() - maxAgeMinutes * 60_000).toISOString();
    const { data, error } = await getSupabaseClient()
      .from("matches")
      .select("*")
      .eq("status", "offered")
      .lt("offered_at", cutoff);
    if (error) throw error;
    return (data ?? []) as Match[];
  },

  async listOpsMatches(): Promise<OpsMatchRow[]> {
    if (!useSupabase()) return localStore.listOpsMatches();
    const { data, error } = await getSupabaseClient()
      .from("matches")
      .select("*, drivers(*), driver_requests(*), loads(*, traders(*))")
      .order("offered_at", { ascending: false });
    if (error) throw error;

    return (data ?? []).map((row: Record<string, unknown>) => {
      const driver = row.drivers as Driver | null;
      const request = row.driver_requests as DriverRequest | null;
      const load = row.loads as (Load & { traders?: Trader | null }) | null;
      const trader = load?.traders ?? null;
      return {
        id: String(row.id),
        short_id: Number(row.short_id),
        status: row.status as Match["status"],
        score_km: Number(row.score_km ?? 0),
        offered_at: String(row.offered_at),
        responded_at: row.responded_at ? String(row.responded_at) : null,
        approved_by: row.approved_by ? String(row.approved_by) : null,
        approved_at: row.approved_at ? String(row.approved_at) : null,
        driver: driver
          ? {
              id: driver.id,
              name: driver.name,
              phone: driver.phone,
              masked_phone: maskPhone(driver.phone),
              vehicle_reg: driver.vehicle_reg,
              vehicle_status: driver.vehicle_status,
              no_show_count: driver.no_show_count,
              assisted_by: driver.assisted_by,
            }
          : null,
        request: request
          ? {
              id: request.id,
              origin_hub: request.origin_hub,
              dest_hub: request.dest_hub,
              transcript: request.transcript,
              extraction: request.extraction,
              source: request.source,
              status: request.status,
            }
          : null,
        load: load
          ? {
              id: load.id,
              short_id: load.short_id,
              pickup_hub: load.pickup_hub,
              drop_hub: load.drop_hub,
              goods: load.goods,
              weight_t: load.weight_t,
              price_inr: load.price_inr,
              pickup_by: load.pickup_by,
              ewb_no: load.ewb_no,
              entry_mode: load.entry_mode,
              status: load.status,
            }
          : null,
        trader: trader
          ? {
              id: trader.id,
              name: trader.name,
              phone: trader.phone,
              masked_phone: maskPhone(trader.phone),
              assisted_by: trader.assisted_by,
            }
          : null,
      };
    });
  },

  async insertMessage(input: {
    direction: "in" | "out";
    phone: string;
    body: string;
    provider_msg_id?: string | null;
    match_id?: string | null;
  }): Promise<{ message: Message; duplicate: boolean }> {
    if (!useSupabase()) return localStore.insertMessage(input);
    const sb = getSupabaseClient();
    if (input.provider_msg_id) {
      const { data: existing } = await sb
        .from("messages")
        .select("*")
        .eq("provider_msg_id", input.provider_msg_id)
        .maybeSingle();
      if (existing) return { message: existing as Message, duplicate: true };
    }
    const { data, error } = await sb
      .from("messages")
      .insert({
        direction: input.direction,
        phone: input.phone,
        body: input.body,
        provider_msg_id: input.provider_msg_id ?? null,
        match_id: input.match_id ?? null,
      })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505" && input.provider_msg_id) {
        const { data: existing } = await sb
          .from("messages")
          .select("*")
          .eq("provider_msg_id", input.provider_msg_id)
          .single();
        return { message: existing as Message, duplicate: true };
      }
      throw error;
    }
    return { message: data as Message, duplicate: false };
  },

  async getMessagesForPhone(phone: string): Promise<Message[]> {
    if (!useSupabase()) return localStore.getMessagesForPhone(phone);
    const { data, error } = await getSupabaseClient()
      .from("messages")
      .select("*")
      .eq("phone", phone)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as Message[];
  },

  async writeAudit(input: Omit<AuditEvent, "id" | "at">): Promise<AuditEvent> {
    if (!useSupabase()) return localStore.writeAudit(input);
    const { data, error } = await getSupabaseClient().from("audit_events").insert(input).select("*").single();
    if (error) throw error;
    return data as AuditEvent;
  },

  async listAuditEvents(limit = 100, entityId?: string): Promise<AuditEvent[]> {
    if (!useSupabase()) return localStore.listAuditEvents(limit, entityId);
    let q = getSupabaseClient().from("audit_events").select("*").order("id", { ascending: false }).limit(limit);
    if (entityId) q = q.eq("entity_id", entityId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as AuditEvent[];
  },

  async getFlag(key: string): Promise<unknown> {
    if (!useSupabase()) return localStore.getFlag(key);
    const { data, error } = await getSupabaseClient().from("system_flags").select("value").eq("key", key).maybeSingle();
    if (error) throw error;
    return data?.value ?? false;
  },

  async setFlag(key: string, value: unknown): Promise<void> {
    if (!useSupabase()) return localStore.setFlag(key, value);
    const { error } = await getSupabaseClient().from("system_flags").upsert({ key, value });
    if (error) throw error;
  },

  async touchKeepAlive(): Promise<string> {
    if (!useSupabase()) return localStore.touchKeepAlive();
    const now = new Date().toISOString();
    const { error } = await getSupabaseClient().from("keep_alive").upsert({ id: 1, pinged_at: now });
    if (error) throw error;
    return now;
  },

  async listOpenLoads(): Promise<Load[]> {
    if (!useSupabase()) return localStore.listOpenLoads();
    const { data, error } = await getSupabaseClient().from("loads").select("*").eq("status", "open");
    if (error) throw error;
    return (data ?? []) as Load[];
  },
};
