import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { haversineKm } from "./geo";
import { SEED_HUBS } from "./seed-data";
import {
  buildExtraSyntheticDrivers,
  buildExtraSyntheticLoads,
  buildExtraSyntheticTraders,
} from "./synthetic-bulk";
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
  MatchStatus,
  Message,
  OpsMatchRow,
  RequestStatus,
  Trader,
} from "./types";
import { maskPhone } from "./templates";

interface StoreData {
  hubs: Hub[];
  drivers: Driver[];
  consents: ConsentRecord[];
  traders: Trader[];
  loads: Load[];
  driver_requests: DriverRequest[];
  matches: Match[];
  messages: Message[];
  audit_events: AuditEvent[];
  system_flags: Record<string, unknown>;
  keep_alive: { id: number; pinged_at: string };
  seq: { load: number; match: number; audit: number };
}

export function hashPhone(phone: string): string {
  return crypto.createHash("sha256").update(phone).digest("hex");
}

function createInitialStore(): StoreData {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
  const hrsFromNow = (h: number) => new Date(now + h * 3_600_000).toISOString();

  const baseDrivers: Driver[] = [
    { id: "10000000-0000-0000-0000-000000000001", phone: "9000000001", name: "Raju Behera", vehicle_reg: "OD 05 X 1234", vehicle_status: "verified", language: "or", no_show_count: 0, assisted_by: null, created_at: minsAgo(300) },
    { id: "10000000-0000-0000-0000-000000000002", phone: "9000000002", name: "Sukanta Swain", vehicle_reg: "OD 02 X 4521", vehicle_status: "verified", language: "or", no_show_count: 0, assisted_by: null, created_at: minsAgo(280) },
    { id: "10000000-0000-0000-0000-000000000003", phone: "9000000003", name: "Manas Rout", vehicle_reg: "OD 13 X 7788", vehicle_status: "unverified", language: "or", no_show_count: 1, assisted_by: "Cuttack Truck Union Desk", created_at: minsAgo(260) },
    { id: "10000000-0000-0000-0000-000000000004", phone: "9000000004", name: "Pradip Mohanty", vehicle_reg: "OD 04 X 9910", vehicle_status: "verified", language: "or", no_show_count: 0, assisted_by: null, created_at: minsAgo(240) },
    { id: "10000000-0000-0000-0000-000000000005", phone: "9000000005", name: "Bikash Das", vehicle_reg: "OD 01 X 3309", vehicle_status: "verified", language: "or", no_show_count: 3, assisted_by: null, created_at: minsAgo(220) },
  ];
  const drivers: Driver[] = [...baseDrivers, ...buildExtraSyntheticDrivers(minsAgo(200))];

  const consents: ConsentRecord[] = drivers.map((d) => ({
    id: crypto.randomUUID(),
    phone_hash: hashPhone(d.phone),
    purpose: "return_load_matching",
    channel: d.assisted_by ? "assisted" : "ivr",
    granted_at: d.created_at,
    withdrawn_at: null,
  }));

  const baseTraders: Trader[] = [
    { id: "20000000-0000-0000-0000-000000000001", phone: "9000010001", name: "Balaram Sahoo (Malgodown)", assisted_by: null, created_at: minsAgo(300) },
    { id: "20000000-0000-0000-0000-000000000002", phone: "9000010002", name: "Nirmala FPO Puri", assisted_by: "Pipili Mandi Desk", created_at: minsAgo(290) },
    { id: "20000000-0000-0000-0000-000000000003", phone: "9000010003", name: "Satyajit Patra Traders", assisted_by: null, created_at: minsAgo(280) },
    { id: "20000000-0000-0000-0000-000000000004", phone: "9000010004", name: "Kalinga Agro Supply", assisted_by: null, created_at: minsAgo(270) },
    { id: "20000000-0000-0000-0000-000000000005", phone: "9000010005", name: "Maa Tarini Hardware", assisted_by: null, created_at: minsAgo(260) },
  ];
  const traders: Trader[] = [...baseTraders, ...buildExtraSyntheticTraders(minsAgo(200))];

  const baseLoads: Load[] = [
    { id: "30000000-0000-0000-0000-000000000041", short_id: 41, trader_id: traders[0].id, pickup_hub: "CTC", drop_hub: "BBSR", goods: "parboiled rice", weight_t: 2.0, price_inr: 2600, pickup_by: hrsFromNow(3), ewb_no: "EWB-OD-1001", entry_mode: "api", status: "open", created_at: minsAgo(120) },
    { id: "30000000-0000-0000-0000-000000000042", short_id: 42, trader_id: traders[2].id, pickup_hub: "CTC", drop_hub: "KHD", goods: "2 t rice bags", weight_t: 2.0, price_inr: 3200, pickup_by: hrsFromNow(4), ewb_no: "EWB-OD-1002", entry_mode: "api", status: "open", created_at: minsAgo(110) },
    { id: "30000000-0000-0000-0000-000000000043", short_id: 43, trader_id: traders[3].id, pickup_hub: "CTC", drop_hub: "BBSR", goods: "chana dal sacks", weight_t: 1.5, price_inr: 2300, pickup_by: hrsFromNow(5), ewb_no: null, entry_mode: "manual", status: "open", created_at: minsAgo(100) },
    { id: "30000000-0000-0000-0000-000000000044", short_id: 44, trader_id: traders[1].id, pickup_hub: "PURI", drop_hub: "BBSR", goods: "40 crates tomato", weight_t: 0.8, price_inr: 2100, pickup_by: hrsFromNow(3), ewb_no: null, entry_mode: "manual", status: "open", created_at: minsAgo(90) },
    { id: "30000000-0000-0000-0000-000000000045", short_id: 45, trader_id: traders[4].id, pickup_hub: "JJP", drop_hub: "CTC", goods: "cement bags", weight_t: 3.0, price_inr: 4100, pickup_by: hrsFromNow(6), ewb_no: "EWB-OD-1003", entry_mode: "api", status: "open", created_at: minsAgo(80) },
    { id: "30000000-0000-0000-0000-000000000046", short_id: 46, trader_id: traders[0].id, pickup_hub: "BBSR", drop_hub: "PURI", goods: "edible oil tins", weight_t: 1.2, price_inr: 2400, pickup_by: hrsFromNow(4), ewb_no: null, entry_mode: "manual", status: "open", created_at: minsAgo(70) },
    { id: "30000000-0000-0000-0000-000000000047", short_id: 47, trader_id: traders[3].id, pickup_hub: "PRD", drop_hub: "CTC", goods: "fertiliser bags", weight_t: 3.5, price_inr: 4400, pickup_by: hrsFromNow(5), ewb_no: null, entry_mode: "manual", status: "open", created_at: minsAgo(60) },
    { id: "30000000-0000-0000-0000-000000000048", short_id: 48, trader_id: traders[4].id, pickup_hub: "RKL", drop_hub: "SBP", goods: "steel TMT bars", weight_t: 5.0, price_inr: 8500, pickup_by: hrsFromNow(8), ewb_no: "EWB-OD-1004", entry_mode: "api", status: "open", created_at: minsAgo(50) },
    { id: "30000000-0000-0000-0000-000000000049", short_id: 49, trader_id: traders[1].id, pickup_hub: "PURI", drop_hub: "BBSR", goods: "fresh brinjal", weight_t: 1.0, price_inr: 2200, pickup_by: hrsFromNow(2), ewb_no: null, entry_mode: "manual", status: "matched", created_at: minsAgo(40) },
    { id: "30000000-0000-0000-0000-000000000050", short_id: 50, trader_id: traders[4].id, pickup_hub: "JJP", drop_hub: "CTC", goods: "fly-ash bricks", weight_t: 3.0, price_inr: 3900, pickup_by: hrsFromNow(2), ewb_no: null, entry_mode: "manual", status: "assigned", created_at: minsAgo(55) },
  ];
  const loads: Load[] = [
    ...baseLoads,
    ...buildExtraSyntheticLoads(traders.map((t) => t.id), 51, 190),
  ];

  const driver_requests: DriverRequest[] = [
    { id: "40000000-0000-0000-0000-000000000101", driver_id: drivers[2].id, origin_hub: "PURI", dest_hub: "BBSR", transcript: "Mu Puri ru Bhubaneswar pheruchi", extraction: { origin: "PURI", destination: "BBSR", confidence: "high" }, source: "voice", status: "matched", created_at: minsAgo(20) },
    { id: "40000000-0000-0000-0000-000000000102", driver_id: drivers[3].id, origin_hub: "JJP", dest_hub: "CTC", transcript: "Jajpur ru Cuttack jibi khali gaadi", extraction: { origin: "JJP", destination: "CTC", confidence: "high" }, source: "voice", status: "matched", created_at: minsAgo(50) },
  ];

  const matches: Match[] = [
    { id: "50000000-0000-0000-0000-000000000124", short_id: 124, request_id: driver_requests[0].id, driver_id: drivers[2].id, load_id: loads[8].id, score_km: 0, status: "accepted", offered_at: minsAgo(15), responded_at: minsAgo(10), approved_by: null, approved_at: null },
    { id: "50000000-0000-0000-0000-000000000119", short_id: 119, request_id: driver_requests[1].id, driver_id: drivers[3].id, load_id: loads[9].id, score_km: 0, status: "contacts_revealed", offered_at: minsAgo(45), responded_at: minsAgo(40), approved_by: "ops:coordinator", approved_at: minsAgo(35) },
  ];

  const audit_events: AuditEvent[] = [
    { id: 1, at: minsAgo(10), actor: "driver", entity: "match", entity_id: matches[0].id, action: "driver_accepted", old_status: "offered", new_status: "accepted", detail: { matchShortId: 124, route: "PURI->BBSR" } },
    { id: 2, at: minsAgo(35), actor: "ops:coordinator", entity: "match", entity_id: matches[1].id, action: "contacts_revealed", old_status: "accepted", new_status: "contacts_revealed", detail: { matchShortId: 119, route: "JJP->CTC" } },
  ];

  return {
    hubs: SEED_HUBS,
    drivers,
    consents,
    traders,
    loads,
    driver_requests,
    matches,
    messages: [],
    audit_events,
    system_flags: { interop_outage: false },
    keep_alive: { id: 1, pinged_at: new Date().toISOString() },
    seq: { load: 240, match: 124, audit: 2 },
  };
}

function getStorePath(): string {
  return process.env.LOCAL_STORE_PATH
    ? path.resolve(process.env.LOCAL_STORE_PATH)
    : path.join(process.cwd(), ".local-data", "store.json");
}

function loadStore(): StoreData {
  const filePath = getStorePath();
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, "utf8");
      return JSON.parse(raw) as StoreData;
    } catch {
      // recreate if corrupted
    }
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(data: StoreData): void {
  const filePath = getStorePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

export const localStore = {
  resetForTests(): void {
    saveStore(createInitialStore());
  },

  async getHubs(): Promise<Hub[]> {
    return loadStore().hubs;
  },

  async listDrivers(): Promise<Driver[]> {
    return loadStore().drivers;
  },

  async getDriverByPhone(phone: string): Promise<Driver | null> {
    const s = loadStore();
    return s.drivers.find((d) => d.phone === phone) ?? null;
  },

  async getDriverById(id: string): Promise<Driver | null> {
    const s = loadStore();
    return s.drivers.find((d) => d.id === id) ?? null;
  },

  async findOrCreateDriver(phone: string, assistedBy?: string | null): Promise<{ driver: Driver; isNew: boolean }> {
    const s = loadStore();
    const existing = s.drivers.find((d) => d.phone === phone);
    if (existing) {
      if (assistedBy && !existing.assisted_by) {
        existing.assisted_by = assistedBy;
        saveStore(s);
      }
      return { driver: existing, isNew: false };
    }
    const created: Driver = {
      id: crypto.randomUUID(),
      phone,
      name: `Driver ${maskPhone(phone)}`,
      vehicle_reg: null,
      vehicle_status: "unverified",
      language: "or",
      no_show_count: 0,
      assisted_by: assistedBy ?? null,
      created_at: new Date().toISOString(),
    };
    s.drivers.push(created);
    saveStore(s);
    return { driver: created, isNew: true };
  },

  async updateDriver(id: string, patch: Partial<Driver>): Promise<Driver | null> {
    const s = loadStore();
    const d = s.drivers.find((x) => x.id === id);
    if (!d) return null;
    Object.assign(d, patch);
    saveStore(s);
    return d;
  },

  async logConsent(phone: string, purpose: string, channel: "ivr" | "sms" | "assisted"): Promise<ConsentRecord> {
    const s = loadStore();
    const rec: ConsentRecord = {
      id: crypto.randomUUID(),
      phone_hash: hashPhone(phone),
      purpose,
      channel,
      granted_at: new Date().toISOString(),
      withdrawn_at: null,
    };
    s.consents.push(rec);
    saveStore(s);
    return rec;
  },

  async hasActiveConsent(phone: string): Promise<boolean> {
    const s = loadStore();
    const h = hashPhone(phone);
    const matching = s.consents.filter((c) => c.phone_hash === h);
    if (matching.length === 0) return false;
    const latest = matching[matching.length - 1];
    return latest.withdrawn_at === null;
  },

  async getConsentsByPhoneHash(phoneHash: string): Promise<ConsentRecord[]> {
    const s = loadStore();
    return s.consents.filter((c) => c.phone_hash === phoneHash);
  },

  async withdrawConsent(phone: string): Promise<{ cancelledMatchIds: string[] }> {
    const s = loadStore();
    const h = hashPhone(phone);
    const now = new Date().toISOString();
    for (const c of s.consents) {
      if (c.phone_hash === h && c.withdrawn_at === null) {
        c.withdrawn_at = now;
      }
    }

    const driver = s.drivers.find((d) => d.phone === phone);
    const cancelledMatchIds: string[] = [];

    if (driver) {
      const openStatuses: MatchStatus[] = ["offered", "pending_approval", "accepted", "contacts_revealed"];
      for (const m of s.matches) {
        if (m.driver_id === driver.id && openStatuses.includes(m.status)) {
          m.status = "cancelled";
          cancelledMatchIds.push(m.id);
          const load = s.loads.find((l) => l.id === m.load_id);
          if (load && (load.status === "matched" || load.status === "assigned")) {
            load.status = "open";
          }
        }
      }
      // Delete driver requests and driver record; remove driver's matches so no orphan PII remains except cancelled log
      s.driver_requests = s.driver_requests.filter((r) => r.driver_id !== driver.id);
      s.drivers = s.drivers.filter((d) => d.id !== driver.id);
    }

    saveStore(s);
    return { cancelledMatchIds };
  },

  async createDriverRequest(input: Omit<DriverRequest, "id" | "created_at">): Promise<DriverRequest> {
    const s = loadStore();
    const rec: DriverRequest = {
      ...input,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    s.driver_requests.push(rec);
    saveStore(s);
    return rec;
  },

  async updateDriverRequest(id: string, patch: Partial<DriverRequest>): Promise<DriverRequest | null> {
    const s = loadStore();
    const req = s.driver_requests.find((r) => r.id === id);
    if (!req) return null;
    Object.assign(req, patch);
    saveStore(s);
    return req;
  },

  async getLatestRequestForDriver(driverId: string): Promise<DriverRequest | null> {
    const s = loadStore();
    const list = s.driver_requests.filter((r) => r.driver_id === driverId);
    return list.length ? list[list.length - 1] : null;
  },

  async getWaitingRequests(withinHours = 2): Promise<DriverRequest[]> {
    const s = loadStore();
    const cutoff = Date.now() - withinHours * 3_600_000;
    return s.driver_requests.filter(
      (r) =>
        r.status === "waiting" &&
        r.origin_hub &&
        r.dest_hub &&
        new Date(r.created_at).getTime() >= cutoff
    );
  },

  async getNeedsHelpRequests(): Promise<Array<{ request: DriverRequest; driver: Driver | null }>> {
    const s = loadStore();
    return s.driver_requests
      .filter((r) => r.status === "needs_help")
      .map((request) => ({
        request,
        driver: s.drivers.find((d) => d.id === request.driver_id) ?? null,
      }))
      .reverse();
  },

  async findLoads(originCode: string, destCode: string, radiusKm = 30): Promise<FindLoadResult[]> {
    const s = loadStore();
    const hubMap = new Map(s.hubs.map((h) => [h.code, h]));
    const o = hubMap.get(originCode);
    const d = hubMap.get(destCode);
    if (!o || !d) return [];

    const candidates: FindLoadResult[] = [];
    for (const l of s.loads) {
      if (l.status !== "open") continue;
      const ph = hubMap.get(l.pickup_hub);
      const dh = hubMap.get(l.drop_hub);
      if (!ph || !dh) continue;
      const pickup_km = haversineKm(o.lat, o.lng, ph.lat, ph.lng);
      const drop_km = haversineKm(d.lat, d.lng, dh.lat, dh.lng);
      if (pickup_km <= radiusKm && drop_km <= radiusKm) {
        candidates.push({
          load_id: l.id,
          pickup_km,
          drop_km,
          score_km: pickup_km + drop_km,
        });
      }
    }

    candidates.sort((a, b) => a.score_km - b.score_km);
    return candidates.slice(0, 3);
  },

  async findOrCreateTrader(phone: string, name?: string | null, assistedBy?: string | null): Promise<Trader> {
    const s = loadStore();
    const existing = s.traders.find((t) => t.phone === phone);
    if (existing) {
      if (name) existing.name = name;
      if (assistedBy) existing.assisted_by = assistedBy;
      saveStore(s);
      return existing;
    }
    const created: Trader = {
      id: crypto.randomUUID(),
      phone,
      name: name ?? `Trader ${maskPhone(phone)}`,
      assisted_by: assistedBy ?? null,
      created_at: new Date().toISOString(),
    };
    s.traders.push(created);
    saveStore(s);
    return created;
  },

  async createLoad(input: Omit<Load, "id" | "short_id" | "created_at">): Promise<Load> {
    const s = loadStore();
    s.seq.load += 1;
    const load: Load = {
      ...input,
      id: crypto.randomUUID(),
      short_id: s.seq.load,
      created_at: new Date().toISOString(),
    };
    s.loads.push(load);
    saveStore(s);
    return load;
  },

  async getLoadById(id: string): Promise<Load | null> {
    return loadStore().loads.find((l) => l.id === id) ?? null;
  },

  async getLoadByShortId(shortId: number): Promise<Load | null> {
    return loadStore().loads.find((l) => l.short_id === shortId) ?? null;
  },

  async getTraderById(id: string): Promise<Trader | null> {
    return loadStore().traders.find((t) => t.id === id) ?? null;
  },

  async updateLoadStatus(id: string, status: LoadStatus): Promise<Load | null> {
    const s = loadStore();
    const load = s.loads.find((l) => l.id === id);
    if (!load) return null;
    load.status = status;
    saveStore(s);
    return load;
  },

  async createMatch(input: Omit<Match, "id" | "short_id" | "offered_at">): Promise<Match> {
    const s = loadStore();
    s.seq.match += 1;
    const match: Match = {
      ...input,
      id: crypto.randomUUID(),
      short_id: s.seq.match,
      offered_at: new Date().toISOString(),
    };
    s.matches.push(match);
    saveStore(s);
    return match;
  },

  async getMatchById(id: string): Promise<Match | null> {
    return loadStore().matches.find((m) => m.id === id) ?? null;
  },

  async getMatchByShortId(shortId: number): Promise<Match | null> {
    return loadStore().matches.find((m) => m.short_id === shortId) ?? null;
  },

  async getMatchesForDriver(driverId: string): Promise<Match[]> {
    return loadStore().matches.filter((m) => m.driver_id === driverId);
  },

  async getMatchesForLoad(loadId: string): Promise<Match[]> {
    return loadStore().matches.filter((m) => m.load_id === loadId);
  },

  async acceptMatchAtomic(matchId: string, loadId: string): Promise<boolean> {
    const s = loadStore();
    const load = s.loads.find((l) => l.id === loadId);
    const match = s.matches.find((m) => m.id === matchId);
    if (!load || !match) return false;
    if (load.status !== "open" || match.status !== "offered") return false;
    load.status = "matched";
    match.status = "accepted";
    match.responded_at = new Date().toISOString();
    saveStore(s);
    return true;
  },

  async updateMatch(id: string, patch: Partial<Match>): Promise<Match | null> {
    const s = loadStore();
    const match = s.matches.find((m) => m.id === id);
    if (!match) return null;
    Object.assign(match, patch);
    saveStore(s);
    return match;
  },

  async getStaleOfferedMatches(maxAgeMinutes = 30): Promise<Match[]> {
    const s = loadStore();
    const cutoff = Date.now() - maxAgeMinutes * 60_000;
    return s.matches.filter(
      (m) => m.status === "offered" && new Date(m.offered_at).getTime() < cutoff
    );
  },

  async listOpsMatches(): Promise<OpsMatchRow[]> {
    const s = loadStore();
    return [...s.matches]
      .sort((a, b) => new Date(b.offered_at).getTime() - new Date(a.offered_at).getTime())
      .map((m) => {
        const driver = s.drivers.find((d) => d.id === m.driver_id) ?? null;
        const request = s.driver_requests.find((r) => r.id === m.request_id) ?? null;
        const load = s.loads.find((l) => l.id === m.load_id) ?? null;
        const trader = load ? s.traders.find((t) => t.id === load.trader_id) ?? null : null;
        return {
          id: m.id,
          short_id: m.short_id,
          status: m.status,
          score_km: m.score_km,
          offered_at: m.offered_at,
          responded_at: m.responded_at,
          approved_by: m.approved_by,
          approved_at: m.approved_at,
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
    const s = loadStore();
    if (input.provider_msg_id) {
      const existing = s.messages.find((m) => m.provider_msg_id === input.provider_msg_id);
      if (existing) {
        return { message: existing, duplicate: true };
      }
    }
    const msg: Message = {
      id: crypto.randomUUID(),
      direction: input.direction,
      phone: input.phone,
      body: input.body,
      provider_msg_id: input.provider_msg_id ?? null,
      match_id: input.match_id ?? null,
      created_at: new Date().toISOString(),
    };
    s.messages.push(msg);
    saveStore(s);
    return { message: msg, duplicate: false };
  },

  async getMessagesForPhone(phone: string): Promise<Message[]> {
    const s = loadStore();
    return s.messages.filter((m) => m.phone === phone);
  },

  async writeAudit(input: Omit<AuditEvent, "id" | "at">): Promise<AuditEvent> {
    const s = loadStore();
    s.seq.audit += 1;
    const ev: AuditEvent = {
      ...input,
      id: s.seq.audit,
      at: new Date().toISOString(),
    };
    s.audit_events.push(ev);
    saveStore(s);
    return ev;
  },

  async listAuditEvents(limit = 100, entityId?: string): Promise<AuditEvent[]> {
    const s = loadStore();
    let list = [...s.audit_events];
    if (entityId) {
      list = list.filter((e) => e.entity_id === entityId);
    }
    return list.sort((a, b) => b.id - a.id).slice(0, limit);
  },

  async getFlag(key: string): Promise<unknown> {
    return loadStore().system_flags[key] ?? false;
  },

  async setFlag(key: string, value: unknown): Promise<void> {
    const s = loadStore();
    s.system_flags[key] = value;
    saveStore(s);
  },

  async touchKeepAlive(): Promise<string> {
    const s = loadStore();
    const now = new Date().toISOString();
    s.keep_alive = { id: 1, pinged_at: now };
    saveStore(s);
    return now;
  },

  async listOpenLoads(): Promise<Load[]> {
    return loadStore().loads.filter((l) => l.status === "open");
  },
};
