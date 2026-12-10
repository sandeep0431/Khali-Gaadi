import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { fuzzyRoute } from "@/lib/fuzzy";
import { createRequestAndOffer, offerNextCandidateForLoad } from "@/lib/match";
import { parseSms } from "@/lib/sms";
import { telephony } from "@/lib/telephony";
import { maskPhone, normalizePhone, renderTemplate } from "@/lib/templates";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      from?: string;
      text?: string;
      msgId?: string;
    };
    const from = normalizePhone(String(body.from ?? ""));
    const text = String(body.text ?? "").trim();
    const msgId = body.msgId ? String(body.msgId) : null;

    if (!from || !text) {
      return NextResponse.json({ error: "Sender phone and text required" }, { status: 400 });
    }

    const { duplicate } = await dbRepo.insertMessage({
      direction: "in",
      phone: from,
      body: text,
      provider_msg_id: msgId,
    });

    if (duplicate) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        log: [`Duplicate SMS ignored (msgId: ${msgId})`],
      });
    }

    const parsed = parseSms(text);
    const log: string[] = [`Inbound SMS from ${maskPhone(from)}: "${text}"`];

    if (parsed.cmd === "STOP") {
      const driver = await dbRepo.getDriverByPhone(from);
      const { cancelledMatchIds } = await dbRepo.withdrawConsent(from);
      await telephony().sendSms(
        from,
        renderTemplate("stopped", driver?.language || "en")
      );
      await audit("driver", "driver", driver?.id ?? null, "consent_withdrawn_sms", {
        cancelledMatchIds,
      });
      log.push("STOP processed: data deleted, open matches cancelled");
      return NextResponse.json({ ok: true, cmd: "STOP", log });
    }

    if (parsed.cmd === "STATUS") {
      const driver = await dbRepo.getDriverByPhone(from);
      if (!driver) {
        await telephony().sendSms(
          from,
          "No active account. Give a missed call to start."
        );
        log.push("STATUS reply: no active account");
        return NextResponse.json({ ok: true, cmd: "STATUS", log });
      }
      const matches = await dbRepo.getMatchesForDriver(driver.id);
      if (matches.length > 0) {
        const latest = matches[0];
        const load = await dbRepo.getLoadById(latest.load_id);
        await telephony().sendSms(
          from,
          `M${latest.short_id} (${load?.pickup_hub ?? "?"} to ${load?.drop_hub ?? "?"}): ${latest.status.replace("_", " ")}.`
        );
        log.push(`STATUS reply sent for M-${latest.short_id} (${latest.status})`);
      } else {
        const reqLatest = await dbRepo.getLatestRequestForDriver(driver.id);
        await telephony().sendSms(
          from,
          reqLatest
            ? `Route ${reqLatest.origin_hub ?? "?"} to ${reqLatest.dest_hub ?? "?"}: ${reqLatest.status}.`
            : "No active route. Give a missed call to check loads."
        );
        log.push("STATUS reply sent for latest request");
      }
      return NextResponse.json({ ok: true, cmd: "STATUS", log });
    }

    if (parsed.cmd === "YES") {
      const driver = await dbRepo.getDriverByPhone(from);
      const match = await dbRepo.getMatchByShortId(parsed.id);
      if (!driver || !match || match.driver_id !== driver.id || match.status !== "offered") {
        await telephony().sendSms(
          from,
          `M${parsed.id} is no longer open. Text STATUS to see your current offer.`
        );
        log.push(`YES M${parsed.id} rejected: match not open for this driver`);
        return NextResponse.json({ ok: true, cmd: "YES", accepted: false, log });
      }

      const accepted = await dbRepo.acceptMatchAtomic(match.id, match.load_id);
      if (!accepted) {
        await dbRepo.updateMatch(match.id, {
          status: "expired",
          responded_at: new Date().toISOString(),
        });
        await telephony().sendSms(
          from,
          `M${parsed.id} is no longer open. Text STATUS to see your current offer.`
        );
        await audit("driver", "match", match.id, "accept_conflict", {
          matchShortId: match.short_id,
        }, "offered", "expired");
        log.push(`YES M${parsed.id} lost race: load already matched`);
        return NextResponse.json({ ok: true, cmd: "YES", accepted: false, log });
      }

      await audit(
        "driver",
        "match",
        match.id,
        "driver_accepted",
        { matchShortId: match.short_id },
        "offered",
        "accepted"
      );
      await telephony().sendSms(
        from,
        `Accepted M${match.short_id}. Ops will confirm and send trader number shortly.`
      );
      log.push(`Match M-${match.short_id} accepted; moved to ops approval queue`);
      return NextResponse.json({ ok: true, cmd: "YES", accepted: true, log });
    }

    if (parsed.cmd === "NO") {
      const driver = await dbRepo.getDriverByPhone(from);
      const match = await dbRepo.getMatchByShortId(parsed.id);
      if (!driver || !match || match.driver_id !== driver.id || match.status !== "offered") {
        await telephony().sendSms(
          from,
          `M${parsed.id} is no longer open. Text STATUS to see your current offer.`
        );
        log.push(`NO M${parsed.id}: not open`);
        return NextResponse.json({ ok: true, cmd: "NO", log });
      }

      await dbRepo.updateMatch(match.id, {
        status: "declined",
        responded_at: new Date().toISOString(),
      });
      await audit(
        "driver",
        "match",
        match.id,
        "driver_declined",
        { matchShortId: match.short_id },
        "offered",
        "declined"
      );
      log.push(`Match M-${match.short_id} declined`);

      // Re-offer this load to another waiting driver if any
      const nextForLoad = await offerNextCandidateForLoad(match.load_id);
      if (nextForLoad) {
        log.push(`Load offered to next waiting driver as M-${nextForLoad.short_id}`);
      }

      // Also offer next load on driver's route if available
      const reqLatest = await dbRepo.getLatestRequestForDriver(driver.id);
      if (reqLatest?.origin_hub && reqLatest.dest_hub) {
        const nextOffer = await createRequestAndOffer(
          driver,
          { origin: reqLatest.origin_hub, destination: reqLatest.dest_hub },
          reqLatest.transcript,
          "sms",
          { afterDecline: match.short_id }
        );
        log.push(...nextOffer.log);
      }

      return NextResponse.json({ ok: true, cmd: "NO", log });
    }

    if (parsed.cmd === "DONE") {
      const match = await dbRepo.getMatchByShortId(parsed.id);
      if (!match) {
        return NextResponse.json({ ok: false, error: "Match not found" }, { status: 404 });
      }
      await dbRepo.updateMatch(match.id, { status: "completed" });
      await dbRepo.updateLoadStatus(match.load_id, "delivered");
      await audit(
        "trader",
        "match",
        match.id,
        "trip_completed",
        { matchShortId: match.short_id },
        match.status,
        "completed"
      );
      log.push(`Match M-${match.short_id} marked delivered by trader`);
      return NextResponse.json({ ok: true, cmd: "DONE", log });
    }

    if (parsed.cmd === "NOSHOW") {
      const match = await dbRepo.getMatchByShortId(parsed.id);
      if (!match) {
        return NextResponse.json({ ok: false, error: "Match not found" }, { status: 404 });
      }
      const driver = await dbRepo.getDriverById(match.driver_id);
      const load = await dbRepo.getLoadById(match.load_id);
      const oldStatus = match.status;

      await dbRepo.updateMatch(match.id, { status: "no_show" });
      if (driver) {
        await dbRepo.updateDriver(driver.id, {
          no_show_count: (driver.no_show_count || 0) + 1,
        });
      }
      if (load) {
        await dbRepo.updateLoadStatus(load.id, "open");
        const trader = await dbRepo.getTraderById(load.trader_id);
        if (trader) {
          await telephony().sendSms(
            trader.phone,
            renderTemplate("no_show_trader", "en", { id: load.short_id })
          );
        }
      }
      await audit(
        "trader",
        "match",
        match.id,
        "no_show_reported",
        { matchShortId: match.short_id },
        oldStatus,
        "no_show"
      );
      const next = load ? await offerNextCandidateForLoad(load.id) : null;
      log.push(
        `No-show recorded for M-${match.short_id}${next ? `; offered to next driver as M-${next.short_id}` : ""}`
      );
      return NextResponse.json({ ok: true, cmd: "NOSHOW", log });
    }

    // ROUTE command (FROM-TO fallback reply, e.g. CTC-BBSR)
    const routeText = parsed.cmd === "ROUTE" ? parsed.text : text;
    const hasConsent = await dbRepo.hasActiveConsent(from);
    if (!hasConsent) {
      await telephony().sendSms(
        from,
        "Give a missed call first and press 1 to consent before searching loads."
      );
      log.push("Route SMS blocked: no active consent");
      return NextResponse.json({ ok: false, error: "Consent required", log }, { status: 403 });
    }

    const driver = (await dbRepo.findOrCreateDriver(from)).driver;
    const hubs = await dbRepo.getHubs();
    const route = fuzzyRoute(routeText, hubs);

    if (!route) {
      await dbRepo.createDriverRequest({
        driver_id: driver.id,
        origin_hub: null,
        dest_hub: null,
        transcript: routeText,
        extraction: { source: "sms_unreadable" },
        source: "sms",
        status: "needs_help",
      });
      await telephony().sendSms(
        from,
        "Call back and press 0 to talk to our desk."
      );
      await audit("system", "driver", driver.id, "route_needs_help", {
        text: routeText,
      });
      log.push("FROM-TO reply unreadable: moved to ops Needs help queue");
      return NextResponse.json({ ok: true, cmd: "ROUTE", needsHelp: true, log });
    }

    const result = await createRequestAndOffer(
      driver,
      route,
      routeText,
      "sms",
      { provider: "sms_from_to" }
    );
    log.push(`FROM-TO parsed: ${route.origin} to ${route.destination}`);
    log.push(...result.log);

    return NextResponse.json({
      ok: true,
      cmd: "ROUTE",
      route,
      matchShortId: result.match?.short_id ?? null,
      log,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process SMS" },
      { status: 500 }
    );
  }
}
