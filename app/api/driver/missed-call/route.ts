import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { normalizePhone, renderTemplate } from "@/lib/templates";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      assistedBy?: string;
      language?: string;
    };
    const phone = normalizePhone(String(body.phone ?? ""));
    if (!phone || phone.length < 8) {
      return NextResponse.json({ error: "Valid phone number required" }, { status: 400 });
    }

    const { driver, isNew } = await dbRepo.findOrCreateDriver(
      phone,
      body.assistedBy?.trim() || null
    );
    const hasConsent = await dbRepo.hasActiveConsent(phone);
    const lang = body.language || driver.language || "or";

    await audit("driver", "driver", driver.id, "missed_call", {
      isNew,
      assistedBy: driver.assisted_by,
    });

    return NextResponse.json({
      driver: {
        id: driver.id,
        name: driver.name,
        vehicle_reg: driver.vehicle_reg,
        vehicle_status: driver.vehicle_status,
        language: driver.language,
        no_show_count: driver.no_show_count,
        assisted_by: driver.assisted_by,
      },
      hasConsent,
      consentPrompt: renderTemplate("consent", lang),
      consentPromptEn: renderTemplate("consent", "en"),
      log: [
        `Missed call received (${isNew ? "new driver" : driver.name || "registered"})`,
        hasConsent
          ? "Active consent on file; ready for voice note or press 1 to re-confirm"
          : "Callback playing consent prompt (press 1 to agree, 9 to stop)",
      ],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to handle missed call" },
      { status: 500 }
    );
  }
}
