import { NextResponse } from "next/server";
import { isOutage } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { expireStaleOffers } from "@/lib/match";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const tab = searchParams.get("tab") || "waiting";

    await expireStaleOffers(30);

    const [allMatches, needsHelpRequests, auditEvents, outage] = await Promise.all([
      dbRepo.listOpsMatches(),
      dbRepo.getNeedsHelpRequests(),
      dbRepo.listAuditEvents(120),
      isOutage(),
    ]);

    const waiting = allMatches.filter(
      (m) => m.status === "accepted" || m.status === "pending_approval"
    );
    const active = allMatches.filter(
      (m) => m.status === "contacts_revealed" || m.status === "offered"
    );
    const history = allMatches.filter(
      (m) =>
        m.status === "completed" ||
        m.status === "no_show" ||
        m.status === "cancelled" ||
        m.status === "declined" ||
        m.status === "expired"
    );

    const counts = {
      waiting: waiting.length,
      active: active.length,
      needsHelp: needsHelpRequests.length,
      audit: auditEvents.length,
    };

    let rows = waiting;
    if (tab === "active") rows = active;
    else if (tab === "history") rows = history;

    return NextResponse.json({
      tab,
      rows,
      needsHelpRequests,
      auditEvents,
      counts,
      outage,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load ops data" },
      { status: 500 }
    );
  }
}
