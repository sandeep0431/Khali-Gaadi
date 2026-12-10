import { NextResponse } from "next/server";
import { audit, isOutage } from "@/lib/audit";
import { SYNTHETIC_VAHAN_RECORDS } from "@/lib/seed-data";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ reg: string }> }
) {
  const { reg } = await params;
  const normalized = decodeURIComponent(reg).replace(/\s+/g, "").toUpperCase();

  if (await isOutage()) {
    await new Promise((r) => setTimeout(r, 4_000));
    await audit("system", "interop", normalized, "vahan_timeout", { outage: true });
    return NextResponse.json({ error: "vahan_unavailable" }, { status: 503 });
  }

  const record = SYNTHETIC_VAHAN_RECORDS[normalized];
  if (!record) {
    return NextResponse.json({
      regNo: reg,
      status: "unverified",
      reason: "not_found_in_mock_vahan",
    });
  }
  return NextResponse.json(record);
}
