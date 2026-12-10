import { NextResponse } from "next/server";
import { audit, isOutage } from "@/lib/audit";
import { getOpsSession } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET() {
  const outage = await isOutage();
  return NextResponse.json({ interop_outage: outage });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { interop_outage?: boolean };
    const session = await getOpsSession();
    const actor = `ops:${session?.actor || "coordinator"}`;
    const prev = await isOutage();
    const next = typeof body.interop_outage === "boolean" ? body.interop_outage : !prev;

    await dbRepo.setFlag("interop_outage", next);
    await audit(
      actor,
      "interop",
      "interop_outage",
      next ? "outage_enabled" : "outage_cleared",
      { interop_outage: next },
      String(prev),
      String(next)
    );

    return NextResponse.json({ interop_outage: next });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to toggle flag" },
      { status: 500 }
    );
  }
}
