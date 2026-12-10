import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Isolate test store in OS temp dir before importing db modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "khali-gaadi-test-"));
process.env.LOCAL_STORE_PATH = path.join(tempDir, "store.json");
process.env.NEXT_PUBLIC_SUPABASE_URL = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";
process.env.SARVAM_API_KEY = "";
process.env.GEMINI_API_KEY = "";

import { fuzzyRoute } from "../lib/fuzzy";
import { parseSms } from "../lib/sms";
import { dbRepo } from "../lib/db";
import { hashPhone, localStore } from "../lib/local-store";
import { createRequestAndOffer, offerNextCandidateForLoad } from "../lib/match";
import { transcribe } from "../lib/stt";
import { extractRoute } from "../lib/extract";
import { createOpsToken, verifyOpsToken } from "../lib/auth";
import { renderTemplate } from "../lib/templates";

async function run() {
  localStore.resetForTests();
  const hubs = await dbRepo.getHubs();

  // 1. Deterministic matching: CTC->BBSR returns loads, far-away CTC->RKL returns nothing
  const ctcBbsr = await dbRepo.findLoads("CTC", "BBSR", 30);
  assert.ok(ctcBbsr.length >= 2, "Expected >=2 loads for CTC->BBSR");
  const farRoute = await dbRepo.findLoads("CTC", "RKL", 30);
  assert.equal(farRoute.length, 0, "Expected 0 loads for far-away CTC->RKL");

  // 2. Fuzzy fallback without Gemini key (English, Odia, alias, code)
  assert.deepEqual(fuzzyRoute("Mu Cuttack ru Bhubaneswar jibi", hubs), {
    origin: "CTC",
    destination: "BBSR",
  });
  assert.deepEqual(fuzzyRoute("କଟକ ରୁ ଭୁବନେଶ୍ୱର", hubs), {
    origin: "CTC",
    destination: "BBSR",
  });
  assert.deepEqual(fuzzyRoute("cuttak-bhubaneshwar", hubs), {
    origin: "CTC",
    destination: "BBSR",
  });
  assert.deepEqual(fuzzyRoute("CTC-BBSR", hubs), {
    origin: "CTC",
    destination: "BBSR",
  });

  // 3. SMS command parser
  assert.deepEqual(parseSms("yes m123"), { cmd: "YES", id: 123 });
  assert.deepEqual(parseSms("YESM123"), { cmd: "YES", id: 123 });
  assert.deepEqual(parseSms("NO M-45"), { cmd: "NO", id: 45 });
  assert.deepEqual(parseSms("STATUS"), { cmd: "STATUS" });
  assert.deepEqual(parseSms("stop"), { cmd: "STOP" });
  assert.deepEqual(parseSms("DONE M119"), { cmd: "DONE", id: 119 });
  assert.deepEqual(parseSms("NOSHOW M119"), { cmd: "NOSHOW", id: 119 });

  // 4. English SMS templates <= 160 chars
  const sampleOffer = renderTemplate("offer", "en", {
    id: 123,
    weight: "2 t",
    goods: "parboiled rice",
    from: "Cuttack",
    to: "Bhubaneswar",
    price: 2600,
    time: "02:30 pm",
  });
  assert.ok(sampleOffer.length <= 160, `Offer SMS too long (${sampleOffer.length})`);

  // 5. Missing Sarvam & Gemini keys gracefully return null (so FROM-TO fallback triggers)
  const sttRes = await transcribe(new Blob([new Uint8Array([1, 2, 3])], { type: "audio/wav" }));
  assert.equal(sttRes.transcript, null);
  const llmRes = await extractRoute("Mu Cuttack ru Bhubaneswar jibi", hubs);
  assert.equal(llmRes, null);

  // 6. Duplicate SMS deduplication by provider_msg_id
  const msg1 = await dbRepo.insertMessage({
    direction: "in",
    phone: "9000000001",
    body: "CTC-BBSR",
    provider_msg_id: "dup-test-1",
  });
  const msg2 = await dbRepo.insertMessage({
    direction: "in",
    phone: "9000000001",
    body: "CTC-BBSR",
    provider_msg_id: "dup-test-1",
  });
  assert.equal(msg1.duplicate, false);
  assert.equal(msg2.duplicate, true);

  // 7. Atomic accept: two drivers cannot accept the same load
  const d1 = (await dbRepo.getDriverByPhone("9000000001"))!;
  const d2 = (await dbRepo.getDriverByPhone("9000000002"))!;
  const req1 = await dbRepo.createDriverRequest({
    driver_id: d1.id,
    origin_hub: "CTC",
    dest_hub: "BBSR",
    transcript: "CTC-BBSR",
    extraction: null,
    source: "sms",
    status: "waiting",
  });
  const req2 = await dbRepo.createDriverRequest({
    driver_id: d2.id,
    origin_hub: "CTC",
    dest_hub: "BBSR",
    transcript: "CTC-BBSR",
    extraction: null,
    source: "sms",
    status: "waiting",
  });
  const targetLoadId = ctcBbsr[0].load_id;
  const m1 = await dbRepo.createMatch({
    request_id: req1.id,
    driver_id: d1.id,
    load_id: targetLoadId,
    score_km: 0,
    status: "offered",
    responded_at: null,
    approved_by: null,
    approved_at: null,
  });
  const m2 = await dbRepo.createMatch({
    request_id: req2.id,
    driver_id: d2.id,
    load_id: targetLoadId,
    score_km: 0,
    status: "offered",
    responded_at: null,
    approved_by: null,
    approved_at: null,
  });

  const ok1 = await dbRepo.acceptMatchAtomic(m1.id, targetLoadId);
  const ok2 = await dbRepo.acceptMatchAtomic(m2.id, targetLoadId);
  assert.equal(ok1, true, "First driver accept must succeed");
  assert.equal(ok2, false, "Second driver accept on same load must fail");

  // 8. No-show reopens load and offers to next waiting driver
  await dbRepo.updateMatch(m1.id, { status: "no_show" });
  await dbRepo.updateDriver(d1.id, { no_show_count: 1 });
  await dbRepo.updateLoadStatus(targetLoadId, "open");
  const d4 = (await dbRepo.getDriverByPhone("9000000004"))!;
  await dbRepo.createDriverRequest({
    driver_id: d4.id,
    origin_hub: "CTC",
    dest_hub: "BBSR",
    transcript: "CTC-BBSR",
    extraction: null,
    source: "sms",
    status: "waiting",
  });
  const reoffered = await offerNextCandidateForLoad(targetLoadId);
  assert.ok(reoffered, "Expected next waiting driver to be offered reopened load");
  assert.equal(reoffered.driver_id, d4.id);

  // 9. Driver with >=3 no-shows has offers held in pending_approval (not banned)
  const d5 = (await dbRepo.getDriverByPhone("9000000005"))!;
  assert.equal(d5.no_show_count, 3);
  const heldRes = await createRequestAndOffer(
    d5,
    { origin: "CTC", destination: "KHD" },
    "CTC-KHD",
    "sms"
  );
  assert.equal(heldRes.match?.status, "pending_approval");

  // 10. Ops token verification
  const token = await createOpsToken("reviewer");
  const verified = await verifyOpsToken(token);
  assert.equal(verified?.actor, "reviewer");
  assert.equal(await verifyOpsToken("bad.token"), null);

  // 11. STOP deletes driver + requests, cancels open matches, keeps hashed consent with withdrawn_at
  const testPhone = "9000000077";
  const { driver: tempDriver } = await dbRepo.findOrCreateDriver(testPhone);
  await dbRepo.logConsent(testPhone, "return_load_matching", "ivr");
  assert.equal(await dbRepo.hasActiveConsent(testPhone), true);
  await createRequestAndOffer(
    tempDriver,
    { origin: "PURI", destination: "BBSR" },
    "PURI-BBSR",
    "sms"
  );
  const { cancelledMatchIds } = await dbRepo.withdrawConsent(testPhone);
  assert.ok(cancelledMatchIds.length >= 1, "Expected open match to be cancelled on STOP");
  assert.equal(await dbRepo.getDriverByPhone(testPhone), null, "Driver row must be deleted");
  assert.equal(await dbRepo.hasActiveConsent(testPhone), false);
  const consentRows = await localStore.getConsentsByPhoneHash(hashPhone(testPhone));
  assert.ok(consentRows.length >= 1 && consentRows[0].withdrawn_at !== null);

  // 12. Production mode must reject local JSON fallback when Supabase env vars are missing
  const prevNodeEnv = process.env.NODE_ENV;
  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  await assert.rejects(
    () => dbRepo.getHubs(),
    /required in production/
  );
  (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;

  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log("All 12 verification checks passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
