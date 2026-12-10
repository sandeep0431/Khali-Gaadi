import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { telephony } from "@/lib/telephony";
import { normalizePhone, renderTemplate } from "@/lib/templates";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      digit?: string | number;
      channel?: "ivr" | "sms" | "assisted";
      language?: string;
    };
    const phone = normalizePhone(String(body.phone ?? ""));
    const digit = String(body.digit ?? "").trim();

    if (!phone || phone.length < 8) {
      return NextResponse.json({ error: "Valid phone number required" }, { status: 400 });
    }

    if (digit === "9") {
      const driver = await dbRepo.getDriverByPhone(phone);
      const { cancelledMatchIds } = await dbRepo.withdrawConsent(phone);
      await telephony().sendSms(
        phone,
        renderTemplate("stopped", driver?.language || body.language || "en")
      );
      await audit("driver", "driver", driver?.id ?? null, "consent_withdrawn", {
        cancelledMatchIds,
        channel: body.channel ?? "ivr",
      });
      return NextResponse.json({
        withdrawn: true,
        cancelledMatchIds,
        log: [
          "Key 9 pressed: consent withdrawn",
          "Driver record, routes and transcripts deleted; open matches cancelled",
          "Hashed consent timestamp retained for compliance",
        ],
      });
    }

    if (digit === "0") {
      const { driver } = await dbRepo.findOrCreateDriver(phone);
      await dbRepo.createDriverRequest({
        driver_id: driver.id,
        origin_hub: null,
        dest_hub: null,
        transcript: "Pressed 0 for ops desk",
        extraction: null,
        source: "ops",
        status: "needs_help",
      });
      await audit("driver", "driver", driver.id, "desk_help_requested", { digit: "0" });
      return NextResponse.json({
        needsHelp: true,
        prompt: "Connected to Khali Gaadi desk queue. An ops reviewer will call back.",
        log: ["Key 0 pressed: queued for ops desk callback"],
      });
    }

    if (digit !== "1") {
      return NextResponse.json(
        { error: "Press 1 to agree, 9 to withdraw, or 0 for help" },
        { status: 400 }
      );
    }

    const { driver } = await dbRepo.findOrCreateDriver(phone);
    if (body.language && ["or", "en", "hi"].includes(body.language)) {
      await dbRepo.updateDriver(driver.id, { language: body.language });
    }

    const channel = body.channel || (driver.assisted_by ? "assisted" : "ivr");
    const consent = await dbRepo.logConsent(phone, "return_load_matching", channel);

    await audit("driver", "driver", driver.id, "consent_granted", {
      purpose: "return_load_matching",
      channel,
    });

    return NextResponse.json({
      consented: true,
      consentId: consent.id,
      prompt: "Say where you are and where you're going (max 20 seconds).",
      log: [
        "Consent recorded (purpose: return_load_matching)",
        "Ready to record voice note (max 20 s)",
      ],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record consent" },
      { status: 500 }
    );
  }
}
