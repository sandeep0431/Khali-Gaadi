import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { getOpsSession } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { offerNextCandidateForLoad } from "@/lib/match";
import { telephony } from "@/lib/telephony";
import { formatShortTime, maskPhone, renderTemplate } from "@/lib/templates";

export async function POST(
  _: Request,
  { params }: { params: Promise<{ id: string; action: string }> }
) {
  try {
    const { id, action } = await params;
    const session = await getOpsSession();
    const actor = `ops:${session?.actor || "coordinator"}`;

    const match = await dbRepo.getMatchById(id);
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    const driver = await dbRepo.getDriverById(match.driver_id);
    const load = await dbRepo.getLoadById(match.load_id);
    const trader = load ? await dbRepo.getTraderById(load.trader_id) : null;
    const hubs = await dbRepo.getHubs();
    const hubMap = new Map(hubs.map((h) => [h.code, h]));
    const oldStatus = match.status;

    if (action === "reveal") {
      if (match.status !== "accepted") {
        return NextResponse.json(
          { error: "Only accepted matches can reveal contacts" },
          { status: 400 }
        );
      }
      await dbRepo.updateMatch(match.id, {
        status: "contacts_revealed",
        approved_by: actor,
        approved_at: new Date().toISOString(),
      });
      if (load) {
        await dbRepo.updateLoadStatus(load.id, "assigned");
      }

      if (driver && trader && load) {
        const pickupPlace = hubMap.get(load.pickup_hub)?.name_en ?? load.pickup_hub;
        await telephony().sendSms(
          driver.phone,
          renderTemplate("reveal_driver", driver.language || "en", {
            id: match.short_id,
            trader_name: trader.name || "Trader",
            trader_phone: trader.phone,
            pickup_place: pickupPlace,
            time: formatShortTime(load.pickup_by),
          }),
          match.id
        );
        await telephony().sendSms(
          trader.phone,
          renderTemplate("reveal_trader", "en", {
            id: load.short_id,
            driver_name: driver.name || "Driver",
            phone: driver.phone,
            reg_no: driver.vehicle_reg || "Unverified vehicle",
          }),
          match.id
        );
      }

      await audit(
        actor,
        "match",
        match.id,
        "contacts_revealed",
        {
          matchShortId: match.short_id,
          loadShortId: load?.short_id,
          vehicleStatus: driver?.vehicle_status,
        },
        oldStatus,
        "contacts_revealed"
      );

      return NextResponse.json({
        ok: true,
        status: "contacts_revealed",
        matchShortId: match.short_id,
        driver: driver
          ? {
              name: driver.name,
              phone: driver.phone,
              vehicle_reg: driver.vehicle_reg,
            }
          : null,
        trader: trader
          ? {
              name: trader.name,
              phone: trader.phone,
            }
          : null,
      });
    }

    if (action === "reject") {
      await dbRepo.updateMatch(match.id, {
        status: "cancelled",
        approved_by: actor,
        approved_at: new Date().toISOString(),
      });
      if (load) {
        await dbRepo.updateLoadStatus(load.id, "open");
      }
      if (driver) {
        await telephony().sendSms(
          driver.phone,
          `Match M${match.short_id} was cancelled by ops. We'll notify you on new loads.`
        );
      }
      await audit(
        actor,
        "match",
        match.id,
        "ops_rejected",
        { matchShortId: match.short_id },
        oldStatus,
        "cancelled"
      );
      if (load) {
        await offerNextCandidateForLoad(load.id);
      }
      return NextResponse.json({ ok: true, status: "cancelled" });
    }

    if (action === "no-show") {
      await dbRepo.updateMatch(match.id, { status: "no_show" });
      if (driver) {
        await dbRepo.updateDriver(driver.id, {
          no_show_count: (driver.no_show_count || 0) + 1,
        });
      }
      if (load) {
        await dbRepo.updateLoadStatus(load.id, "open");
      }
      if (trader && load) {
        await telephony().sendSms(
          trader.phone,
          renderTemplate("no_show_trader", "en", { id: load.short_id }),
          match.id
        );
      }
      await audit(
        actor,
        "match",
        match.id,
        "ops_marked_noshow",
        {
          matchShortId: match.short_id,
          newNoShowCount: (driver?.no_show_count || 0) + 1,
        },
        oldStatus,
        "no_show"
      );
      const nextMatch = load ? await offerNextCandidateForLoad(load.id) : null;
      return NextResponse.json({
        ok: true,
        status: "no_show",
        reofferedMatchShortId: nextMatch?.short_id ?? null,
      });
    }

    if (action === "complete") {
      await dbRepo.updateMatch(match.id, { status: "completed" });
      if (load) {
        await dbRepo.updateLoadStatus(load.id, "delivered");
      }
      await audit(
        actor,
        "match",
        match.id,
        "ops_completed",
        { matchShortId: match.short_id },
        oldStatus,
        "completed"
      );
      return NextResponse.json({ ok: true, status: "completed" });
    }

    if (action === "approve-offer") {
      if (match.status !== "pending_approval" || !driver || !load) {
        return NextResponse.json(
          { error: "Only pending_approval matches can be approved" },
          { status: 400 }
        );
      }
      await dbRepo.updateMatch(match.id, {
        status: "offered",
        offered_at: new Date().toISOString(),
        approved_by: actor,
      });
      const lang = driver.language || "en";
      const fromName = hubMap.get(load.pickup_hub)?.name_en ?? load.pickup_hub;
      const toName = hubMap.get(load.drop_hub)?.name_en ?? load.drop_hub;
      await telephony().sendSms(
        driver.phone,
        renderTemplate("offer", lang, {
          id: match.short_id,
          weight: `${load.weight_t} t`,
          goods: load.goods,
          from: fromName,
          to: toName,
          price: load.price_inr ?? 0,
          time: formatShortTime(load.pickup_by),
        }),
        match.id
      );
      if (trader) {
        await telephony().sendSms(
          trader.phone,
          renderTemplate("trader_masked", "en", {
            id: load.short_id,
            masked: maskPhone(driver.phone),
          }),
          match.id
        );
      }
      await audit(
        actor,
        "match",
        match.id,
        "ops_approved_offer",
        { matchShortId: match.short_id },
        oldStatus,
        "offered"
      );
      return NextResponse.json({ ok: true, status: "offered" });
    }

    if (action === "expire-now") {
      if (match.status !== "offered") {
        return NextResponse.json(
          { error: "Only offered matches can be expired" },
          { status: 400 }
        );
      }
      await dbRepo.updateMatch(match.id, {
        status: "expired",
        responded_at: new Date().toISOString(),
      });
      await audit(
        actor,
        "match",
        match.id,
        "offer_expired",
        { matchShortId: match.short_id, triggeredBy: actor },
        oldStatus,
        "expired"
      );
      const next = load ? await offerNextCandidateForLoad(load.id) : null;
      return NextResponse.json({
        ok: true,
        status: "expired",
        reofferedMatchShortId: next?.short_id ?? null,
      });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 500 }
    );
  }
}
