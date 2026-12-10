import { NextResponse } from "next/server";
import { audit, isOutage } from "@/lib/audit";
import { dbRepo } from "@/lib/db";
import { matchWaitingDriverForNewLoad } from "@/lib/match";
import { maskPhone, normalizePhone } from "@/lib/templates";

export async function GET() {
  try {
    const [loads, opsMatches, outage] = await Promise.all([
      dbRepo.listOpenLoads(),
      dbRepo.listOpsMatches(),
      isOutage(),
    ]);

    // Never expose full driver phone numbers in trader-facing views
    const activeByLoad = new Map<string, { matchShortId: number; status: string; driverMasked: string }>();
    for (const m of opsMatches) {
      if (m.load && !activeByLoad.has(m.load.id)) {
        activeByLoad.set(m.load.id, {
          matchShortId: m.short_id,
          status: m.status,
          driverMasked: m.driver?.masked_phone ?? "XXXXXX",
        });
      }
    }

    const sorted = [...loads].sort((a, b) => b.short_id - a.short_id);
    const visible = sorted.slice(0, 60);

    return NextResponse.json({
      loads: visible.map((l) => ({
        id: l.id,
        short_id: l.short_id,
        pickup_hub: l.pickup_hub,
        drop_hub: l.drop_hub,
        goods: l.goods,
        weight_t: l.weight_t,
        price_inr: l.price_inr,
        pickup_by: l.pickup_by,
        ewb_no: l.ewb_no,
        entry_mode: l.entry_mode,
        status: l.status,
        match: activeByLoad.get(l.id) ?? null,
      })),
      totalOpen: loads.length,
      outage,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load trader board" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      traderName?: string;
      assistedBy?: string;
      pickupHub?: string;
      dropHub?: string;
      goods?: string;
      weightT?: number | string;
      priceInr?: number | string;
      pickupBy?: string;
      ewbNo?: string;
      entryMode?: "api" | "manual";
    };

    const phone = normalizePhone(String(body.phone ?? ""));
    const pickupHub = String(body.pickupHub ?? "").trim().toUpperCase();
    const dropHub = String(body.dropHub ?? "").trim().toUpperCase();
    const goods = String(body.goods ?? "").trim();
    const weightT = Number(body.weightT);
    const priceInr = body.priceInr ? Number(body.priceInr) : null;

    if (!phone || phone.length < 8) {
      return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
    }
    if (!pickupHub || !dropHub || pickupHub === dropHub) {
      return NextResponse.json(
        { error: "Select distinct pickup and drop hubs." },
        { status: 400 }
      );
    }
    if (!goods || !Number.isFinite(weightT) || weightT <= 0) {
      return NextResponse.json(
        { error: "Enter goods description and weight in tonnes." },
        { status: 400 }
      );
    }

    const trader = await dbRepo.findOrCreateTrader(
      phone,
      body.traderName?.trim() || null,
      body.assistedBy?.trim() || null
    );

    const outage = await isOutage();
    const entryMode = body.entryMode === "api" && !outage ? "api" : "manual";

    const load = await dbRepo.createLoad({
      trader_id: trader.id,
      pickup_hub: pickupHub,
      drop_hub: dropHub,
      goods,
      weight_t: weightT,
      price_inr: priceInr && Number.isFinite(priceInr) ? Math.round(priceInr) : null,
      pickup_by: body.pickupBy || new Date(Date.now() + 3 * 3_600_000).toISOString(),
      ewb_no: body.ewbNo?.trim() || null,
      entry_mode: entryMode,
      status: "open",
    });

    await audit("trader", "load", load.id, outage ? "load_posted_during_outage" : "load_posted", {
      loadShortId: load.short_id,
      route: `${pickupHub}->${dropHub}`,
      entryMode,
      assistedBy: trader.assisted_by,
      traderMasked: maskPhone(trader.phone),
    });

    const match = await matchWaitingDriverForNewLoad(load);

    return NextResponse.json({
      load: {
        id: load.id,
        short_id: load.short_id,
        pickup_hub: load.pickup_hub,
        drop_hub: load.drop_hub,
        goods: load.goods,
        weight_t: load.weight_t,
        price_inr: load.price_inr,
        status: load.status,
      },
      matchOffered: match ? { short_id: match.short_id } : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post load" },
      { status: 500 }
    );
  }
}
