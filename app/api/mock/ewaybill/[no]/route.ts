import { NextResponse } from "next/server";
import { audit, isOutage } from "@/lib/audit";
import { SYNTHETIC_EWAY_BILLS } from "@/lib/seed-data";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ no: string }> }
) {
  const { no } = await params;
  const key = decodeURIComponent(no).trim().toUpperCase();

  if (await isOutage()) {
    // Callers enforce a 3s timeout, so 4s triggers outage fallback cleanly
    await new Promise((r) => setTimeout(r, 4_000));
    await audit("system", "interop", key, "ewaybill_timeout", { outage: true });
    return NextResponse.json(
      { error: "ewaybill_unavailable" },
      { status: 503 }
    );
  }

  const bill = SYNTHETIC_EWAY_BILLS[key];
  if (!bill) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json(bill);
}
