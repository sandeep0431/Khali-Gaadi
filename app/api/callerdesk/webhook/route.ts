import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { normalizePhone, renderTemplate } from "@/lib/templates";

/**
 * Optional CallerDesk webhook adapter.
 * Maps provider call/DTMF events to the same driver handlers used by /sim.
 */
export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as {
      event?: string;
      caller?: string;
      digit?: string;
    };
    const phone = normalizePhone(String(payload.caller ?? ""));
    if (!phone) {
      return NextResponse.json({ error: "Missing caller" }, { status: 400 });
    }

    if (payload.event === "missed_call") {
      const { driver } = await dbRepo.findOrCreateDriver(phone);
      await audit("callerdesk", "driver", driver.id, "missed_call_webhook", payload);
      return NextResponse.json({
        action: "play_consent",
        prompt: renderTemplate("consent", driver.language || "or"),
      });
    }

    if (payload.event === "dtmf" && payload.digit === "1") {
      await dbRepo.logConsent(phone, "return_load_matching", "ivr");
      return NextResponse.json({ action: "record_voice_note", maxSeconds: 20 });
    }

    if (payload.event === "dtmf" && payload.digit === "9") {
      await dbRepo.withdrawConsent(phone);
      return NextResponse.json({ action: "hangup", message: renderTemplate("stopped", "en") });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook failed" },
      { status: 500 }
    );
  }
}
