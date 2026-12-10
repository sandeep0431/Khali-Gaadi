import { audit } from "./audit";
import { dbRepo } from "./db";
import { haversineKm } from "./geo";
import { telephony } from "./telephony";
import { formatShortTime, maskPhone, renderTemplate } from "./templates";
import { Driver, DriverRequest, Hub, Load, Match } from "./types";

function getRadiusKm(): number {
  const raw = Number(process.env.MATCH_RADIUS_KM || "30");
  return Number.isFinite(raw) && raw > 0 ? raw : 30;
}

function hubMap(hubs: Hub[]): Map<string, Hub> {
  return new Map(hubs.map((h) => [h.code, h]));
}

function hubLabel(map: Map<string, Hub>, code: string, lang: string): string {
  const h = map.get(code);
  if (!h) return code;
  if (lang === "or" && h.name_or) return h.name_or;
  return h.name_en;
}

export async function sendOfferForLoadAndRequest(
  driver: Driver,
  request: DriverRequest,
  load: Load,
  scoreKm: number,
  hubs?: Hub[]
): Promise<{ match: Match; log: string[]; needsApproval: boolean }> {
  const allHubs = hubs ?? (await dbRepo.getHubs());
  const hMap = hubMap(allHubs);
  const log: string[] = [];

  // Workflow Drill 2 rule: At 3 no-shows, new offers need ops approval first (not a ban)
  if (driver.no_show_count >= 3) {
    const match = await dbRepo.createMatch({
      request_id: request.id,
      driver_id: driver.id,
      load_id: load.id,
      score_km: scoreKm,
      status: "pending_approval",
      responded_at: null,
      approved_by: null,
      approved_at: null,
    });
    await dbRepo.updateDriverRequest(request.id, { status: "matched" });
    await audit("system", "match", match.id, "offer_held_for_ops", {
      matchShortId: match.short_id,
      reason: "driver_no_show_count_>=_3",
      noShowCount: driver.no_show_count,
    }, null, "pending_approval");
    log.push(`Driver has ${driver.no_show_count} no-shows: match M-${match.short_id} queued for ops approval`);
    return { match, log, needsApproval: true };
  }

  const match = await dbRepo.createMatch({
    request_id: request.id,
    driver_id: driver.id,
    load_id: load.id,
    score_km: scoreKm,
    status: "offered",
    responded_at: null,
    approved_by: null,
    approved_at: null,
  });

  await dbRepo.updateDriverRequest(request.id, { status: "matched" });

  const lang = driver.language || "en";
  const offerText = renderTemplate("offer", lang, {
    id: match.short_id,
    weight: `${load.weight_t} t`,
    goods: load.goods,
    from: hubLabel(hMap, load.pickup_hub, lang),
    to: hubLabel(hMap, load.drop_hub, lang),
    price: load.price_inr ?? 0,
    time: formatShortTime(load.pickup_by),
  });

  await telephony().sendSms(driver.phone, offerText, match.id);

  const trader = await dbRepo.getTraderById(load.trader_id);
  if (trader) {
    const traderMsg = renderTemplate("trader_masked", "en", {
      id: load.short_id,
      masked: maskPhone(driver.phone),
    });
    await telephony().sendSms(trader.phone, traderMsg, match.id);
  }

  await audit("system", "match", match.id, "offer_sent", {
    matchShortId: match.short_id,
    loadShortId: load.short_id,
    scoreKm: Math.round(scoreKm * 10) / 10,
    driverMasked: maskPhone(driver.phone),
  }, null, "offered");

  log.push(`Offer M-${match.short_id} sent (L-${load.short_id}, ${load.pickup_hub} to ${load.drop_hub})`);
  return { match, log, needsApproval: false };
}

export async function createRequestAndOffer(
  driver: Driver,
  route: { origin: string; destination: string },
  transcript: string | null,
  source: "voice" | "sms" | "ops",
  extraction: Record<string, unknown> | null = null
): Promise<{ request: DriverRequest; match?: Match; log: string[] }> {
  const log: string[] = [];
  const radius = getRadiusKm();
  const hubs = await dbRepo.getHubs();

  const request = await dbRepo.createDriverRequest({
    driver_id: driver.id,
    origin_hub: route.origin,
    dest_hub: route.destination,
    transcript,
    extraction,
    source,
    status: "waiting",
  });

  const candidates = await dbRepo.findLoads(route.origin, route.destination, radius);
  log.push(`${candidates.length} open load${candidates.length === 1 ? "" : "s"} found within ${radius} km`);

  if (candidates.length === 0) {
    await telephony().sendSms(
      driver.phone,
      renderTemplate("no_load", driver.language || "en")
    );
    await audit("system", "driver", driver.id, "no_matching_load", {
      origin: route.origin,
      destination: route.destination,
    });
    log.push("No matching load; request kept waiting for 2 hours");
    return { request, log };
  }

  // Pick the best candidate that this driver hasn't already declined or no-showed
  const priorDriverMatches = await dbRepo.getMatchesForDriver(driver.id);
  const excludedLoadIds = new Set(
    priorDriverMatches
      .filter((m) => m.status === "declined" || m.status === "no_show")
      .map((m) => m.load_id)
  );

  const chosen = candidates.find((c) => !excludedLoadIds.has(c.load_id)) ?? candidates[0];
  const load = await dbRepo.getLoadById(chosen.load_id);
  if (!load || load.status !== "open") {
    await telephony().sendSms(
      driver.phone,
      renderTemplate("no_load", driver.language || "en")
    );
    log.push("Candidate load no longer open; request kept waiting");
    return { request, log };
  }

  const offerRes = await sendOfferForLoadAndRequest(
    driver,
    request,
    load,
    chosen.score_km,
    hubs
  );
  log.push(...offerRes.log);
  return { request, match: offerRes.match, log };
}

/**
 * When a driver declines, expires, or no-shows a load, offer it to the next
 * waiting candidate on a matching corridor (within radius km) who hasn't tried it yet.
 */
export async function offerNextCandidateForLoad(loadId: string): Promise<Match | null> {
  const load = await dbRepo.getLoadById(loadId);
  if (!load || load.status !== "open") return null;

  const radius = getRadiusKm();
  const hubs = await dbRepo.getHubs();
  const hMap = hubMap(hubs);
  const ph = hMap.get(load.pickup_hub);
  const dh = hMap.get(load.drop_hub);
  if (!ph || !dh) return null;

  const existingLoadMatches = await dbRepo.getMatchesForLoad(load.id);
  const triedDriverIds = new Set(existingLoadMatches.map((m) => m.driver_id));

  const waiting = await dbRepo.getWaitingRequests(2);
  let best: { req: DriverRequest; driver: Driver; score: number } | null = null;

  for (const req of waiting) {
    if (!req.origin_hub || !req.dest_hub) continue;
    if (triedDriverIds.has(req.driver_id)) continue;
    const oh = hMap.get(req.origin_hub);
    const dhub = hMap.get(req.dest_hub);
    if (!oh || !dhub) continue;

    const pKm = haversineKm(oh.lat, oh.lng, ph.lat, ph.lng);
    const dKm = haversineKm(dhub.lat, dhub.lng, dh.lat, dh.lng);
    if (pKm <= radius && dKm <= radius) {
      const driver = await dbRepo.getDriverById(req.driver_id);
      if (!driver) continue;
      const score = pKm + dKm;
      if (!best || score < best.score) {
        best = { req, driver, score };
      }
    }
  }

  if (!best) return null;

  const res = await sendOfferForLoadAndRequest(
    best.driver,
    best.req,
    load,
    best.score,
    hubs
  );
  return res.match;
}

/**
 * Called when a trader posts a new load: checks if a waiting driver matches immediately.
 */
export async function matchWaitingDriverForNewLoad(load: Load): Promise<Match | null> {
  return offerNextCandidateForLoad(load.id);
}

/**
 * Expire offers older than maxAgeMinutes (default 30 min per FR-17),
 * reopen load if needed, and offer to next candidate.
 */
export async function expireStaleOffers(maxAgeMinutes = 30): Promise<number> {
  const stale = await dbRepo.getStaleOfferedMatches(maxAgeMinutes);
  let count = 0;
  for (const m of stale) {
    await dbRepo.updateMatch(m.id, {
      status: "expired",
      responded_at: new Date().toISOString(),
    });
    await audit("system", "match", m.id, "offer_expired", {
      matchShortId: m.short_id,
      ageMinutes: maxAgeMinutes,
    }, "offered", "expired");
    await offerNextCandidateForLoad(m.load_id);
    count += 1;
  }
  return count;
}
