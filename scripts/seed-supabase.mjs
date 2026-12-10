import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createRequire } from "node:module";

// Load .env.local if present
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const { execSync } = require("node:child_process");
execSync("npx tsc -p tests/tsconfig.json", { stdio: "inherit" });

const { SEED_HUBS } = require("../.local-data/test-dist/lib/seed-data.js");
const {
  buildExtraSyntheticDrivers,
  buildExtraSyntheticTraders,
  buildExtraSyntheticLoads,
} = require("../.local-data/test-dist/lib/synthetic-bulk.js");

const sb = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  console.log(`Upserting ${SEED_HUBS.length} Odisha district hubs...`);
  const { error: hubErr } = await sb.from("hubs").upsert(SEED_HUBS, { onConflict: "code" });
  if (hubErr) throw hubErr;

  const nowIso = new Date().toISOString();
  const extraDrivers = buildExtraSyntheticDrivers(nowIso);
  console.log(`Upserting ${extraDrivers.length} synthetic drivers...`);
  const { error: drvErr } = await sb.from("drivers").upsert(extraDrivers, { onConflict: "phone" });
  if (drvErr) throw drvErr;

  for (const d of extraDrivers) {
    const phoneHash = crypto.createHash("sha256").update(d.phone).digest("hex");
    const { data: existing } = await sb
      .from("consents")
      .select("id")
      .eq("phone_hash", phoneHash)
      .limit(1);
    if (!existing || existing.length === 0) {
      await sb.from("consents").insert({
        phone_hash: phoneHash,
        purpose: "return_load_matching",
        channel: d.assisted_by ? "assisted" : "ivr",
        granted_at: nowIso,
      });
    }
  }

  const extraTraders = buildExtraSyntheticTraders(nowIso);
  console.log(`Upserting ${extraTraders.length} synthetic traders...`);
  const { error: trdErr } = await sb.from("traders").upsert(extraTraders, { onConflict: "id" });
  if (trdErr) throw trdErr;

  const baseTraderIds = [
    "20000000-0000-0000-0000-000000000001",
    "20000000-0000-0000-0000-000000000002",
    "20000000-0000-0000-0000-000000000003",
    "20000000-0000-0000-0000-000000000004",
    "20000000-0000-0000-0000-000000000005",
    ...extraTraders.map((t) => t.id),
  ];

  // Fetch existing load IDs so we only insert missing ones (letting Postgres advance short_id serial cleanly)
  const { data: existingLoads, error: exErr } = await sb.from("loads").select("id");
  if (exErr) throw exErr;
  const existingIds = new Set((existingLoads ?? []).map((r) => r.id));

  const extraLoads = buildExtraSyntheticLoads(baseTraderIds, 51, 190)
    .filter((l) => !existingIds.has(l.id))
    .map(({ short_id: _omit, ...rest }) => rest);

  if (extraLoads.length > 0) {
    console.log(`Inserting ${extraLoads.length} new synthetic loads across Odisha districts...`);
    const chunkSize = 50;
    for (let i = 0; i < extraLoads.length; i += chunkSize) {
      const chunk = extraLoads.slice(i, i + chunkSize);
      const { error: loadErr } = await sb.from("loads").insert(chunk);
      if (loadErr) throw loadErr;
    }
  } else {
    console.log("All 190 extra synthetic loads already exist.");
  }

  const { count: hubCount } = await sb.from("hubs").select("*", { count: "exact", head: true });
  const { count: driverCount } = await sb.from("drivers").select("*", { count: "exact", head: true });
  const { count: traderCount } = await sb.from("traders").select("*", { count: "exact", head: true });
  const { count: loadCount } = await sb.from("loads").select("*", { count: "exact", head: true });

  console.log(
    `Done! Live counts -> hubs: ${hubCount}, drivers: ${driverCount}, traders: ${traderCount}, loads: ${loadCount}`
  );
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
