import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { extractRoute } from "@/lib/extract";
import { fuzzyRoute } from "@/lib/fuzzy";
import { createRequestAndOffer } from "@/lib/match";
import { transcribe } from "@/lib/stt";
import { telephony } from "@/lib/telephony";
import { normalizePhone, renderTemplate } from "@/lib/templates";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const phone = normalizePhone(String(form.get("phone") ?? ""));
    const audio = form.get("audio") as Blob | null;
    const simulatedTranscript = form.get("simulatedTranscript")
      ? String(form.get("simulatedTranscript")).trim()
      : null;

    if (!phone || phone.length < 8) {
      return NextResponse.json({ error: "Valid phone number required" }, { status: 400 });
    }

    const hasConsent = await dbRepo.hasActiveConsent(phone);
    if (!hasConsent) {
      return NextResponse.json(
        { error: "Active consent required before recording voice note" },
        { status: 403 }
      );
    }

    const driver = await dbRepo.getDriverByPhone(phone);
    if (!driver) {
      return NextResponse.json({ error: "Driver record not found" }, { status: 404 });
    }

    const hubs = await dbRepo.getHubs();
    const log: string[] = [];

    let transcript: string | null = null;
    let sttProvider: string = "none";

    if (audio && audio.size > 0) {
      // Audio stays in memory only for transcription and is discarded when this handler returns
      const stt = await transcribe(audio);
      transcript = stt.transcript;
      sttProvider = stt.provider;
    }

    if (!transcript && simulatedTranscript !== null) {
      transcript = simulatedTranscript || null;
      sttProvider = transcript ? "demo_transcript" : "none";
    }

    log.push(
      transcript
        ? `Transcript (${sttProvider}): "${transcript}"`
        : "Transcript: (empty or unclear)"
    );
    log.push("Audio discarded after transcription");

    let route: { origin: string; destination: string } | null = null;
    let extractionMeta: Record<string, unknown> | null = null;

    if (transcript) {
      const llm = await extractRoute(transcript, hubs);
      if (llm) {
        route = { origin: llm.origin, destination: llm.destination };
        extractionMeta = { ...llm };
        log.push(`AI extraction (high confidence): ${route.origin} to ${route.destination}`);
      } else {
        const fuzzy = fuzzyRoute(transcript, hubs);
        if (fuzzy) {
          route = fuzzy;
          extractionMeta = { ...fuzzy, provider: "fuzzy_fallback", confidence: "deterministic" };
          log.push(`Fuzzy fallback matched: ${route.origin} to ${route.destination}`);
        }
      }
    }

    if (!route) {
      await dbRepo.createDriverRequest({
        driver_id: driver.id,
        origin_hub: null,
        dest_hub: null,
        transcript,
        extraction: { confidence: "low", sttProvider },
        source: "voice",
        status: "waiting",
      });
      await telephony().sendSms(
        driver.phone,
        renderTemplate("fallback_route", driver.language || "en")
      );
      await audit("system", "driver", driver.id, "route_fallback_sms", {
        transcript,
        sttProvider,
      });
      log.push("Route unclear: FROM-TO SMS sent (reply like CTC-BBSR)");
      return NextResponse.json({ log, fallbackSmsSent: true });
    }

    const result = await createRequestAndOffer(
      driver,
      route,
      transcript,
      "voice",
      extractionMeta
    );
    log.push(...result.log);

    return NextResponse.json({
      log,
      route,
      matchShortId: result.match?.short_id ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Voice processing failed" },
      { status: 500 }
    );
  }
}
