import { NextResponse } from "next/server";
import { audit, isOutage } from "@/lib/audit";
import { normalizeEwbNo, SEED_HUBS, SYNTHETIC_EWAY_BILLS } from "@/lib/seed-data";
import { buildExtraSyntheticLoads } from "@/lib/synthetic-bulk";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ no: string }> }
) {
  const { no } = await params;
  const key = normalizeEwbNo(decodeURIComponent(no));

  if (await isOutage()) {
    // Callers enforce a 3s timeout, so 4s triggers outage fallback cleanly
    await new Promise((r) => setTimeout(r, 4_000));
    await audit("system", "interop", key, "ewaybill_timeout", { outage: true });
    return NextResponse.json(
      { error: "ewaybill_unavailable" },
      { status: 503 }
    );
  }

  let bill = SYNTHETIC_EWAY_BILLS[key];

  // Also resolve bulk-seeded EWB-OD-1010..1199 numbers consistently
  if (!bill && /^EWB-OD-1(0[1-9]\d|1\d\d)$/.test(key)) {
    const num = Number(key.slice(-4));
    const idx = num - 1010;
    const bulk = buildExtraSyntheticLoads(["20000000-0000-0000-0000-000000000001"], 51, 190);
    const matched = bulk[idx];
    if (matched) {
      const hubMap = new Map(SEED_HUBS.map((h) => [h.code, h]));
      const fromName = hubMap.get(matched.pickup_hub)?.name_en ?? matched.pickup_hub;
      const toName = hubMap.get(matched.drop_hub)?.name_en ?? matched.drop_hub;
      bill = {
        ewbNo: key,
        fromHub: matched.pickup_hub,
        fromPlace: `${fromName} Mandi Yard`,
        toHub: matched.drop_hub,
        toPlace: `${toName} Market Yard`,
        goods: matched.goods,
        weightKg: Math.round(matched.weight_t * 1000),
        suggestedPriceInr: matched.price_inr ?? 2800,
        validUpto: "2026-12-31T21:00:00+05:30",
      };
    }
  }

  if (!bill) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json(bill);
}
