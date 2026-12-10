import { NextResponse } from "next/server";
import { dbRepo } from "@/lib/db";
import { normalizePhone } from "@/lib/templates";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = normalizePhone(searchParams.get("phone") || "");
    if (!phone) {
      return NextResponse.json({ messages: [], hasConsent: false });
    }

    const [messages, hasConsent, driver] = await Promise.all([
      dbRepo.getMessagesForPhone(phone),
      dbRepo.hasActiveConsent(phone),
      dbRepo.getDriverByPhone(phone),
    ]);

    return NextResponse.json({
      messages,
      hasConsent,
      driver: driver
        ? {
            id: driver.id,
            name: driver.name,
            vehicle_reg: driver.vehicle_reg,
            vehicle_status: driver.vehicle_status,
            no_show_count: driver.no_show_count,
            language: driver.language,
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch inbox" },
      { status: 500 }
    );
  }
}
