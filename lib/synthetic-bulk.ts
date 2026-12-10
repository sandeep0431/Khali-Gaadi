import { Load, Driver, Trader } from "./types";
import { maskPhone } from "./templates";

// Realistic Odisha district-to-district corridors (excludes CTC->RKL so far-route tests stay 0)
export const ODISHA_DISTRICT_CORRIDORS: Array<[string, string]> = [
  ["CTC", "BBSR"], ["BBSR", "CTC"], ["CTC", "KHD"], ["KHD", "CTC"],
  ["PURI", "BBSR"], ["BBSR", "PURI"], ["PURI", "KHD"], ["KHD", "NYG"],
  ["NYG", "BBSR"], ["NYG", "KDM"], ["JJP", "CTC"], ["CTC", "JJP"],
  ["JJP", "BHD"], ["BHD", "BLS"], ["BLS", "BHD"], ["BLS", "MBJ"],
  ["MBJ", "BLS"], ["MBJ", "KJR"], ["KJR", "JJP"], ["KJR", "ANG"],
  ["ANG", "DNK"], ["DNK", "CTC"], ["DNK", "ANG"], ["PRD", "CTC"],
  ["PRD", "JTS"], ["JTS", "CTC"], ["JTS", "KDP"], ["KDP", "CTC"],
  ["KDP", "PRD"], ["BAM", "BBSR"], ["BBSR", "BAM"], ["BAM", "GJP"],
  ["GJP", "BAM"], ["BAM", "NYG"], ["SBP", "BGH"], ["BGH", "SBP"],
  ["SBP", "JSG"], ["JSG", "SBP"], ["JSG", "SNG"], ["SNG", "RKL"],
  ["RKL", "JSG"], ["RKL", "KJR"], ["SBP", "DGR"], ["DGR", "ANG"],
  ["SBP", "BLG"], ["BLG", "SBP"], ["BLG", "SNP"], ["SNP", "BDH"],
  ["BDH", "ANG"], ["BDH", "KDM"], ["KDM", "BAM"], ["BLG", "KLH"],
  ["KLH", "BLG"], ["KLH", "NPD"], ["NPD", "BGH"], ["BGH", "BLG"],
  ["KLH", "RGD"], ["RGD", "KPT"], ["KPT", "RGD"], ["KPT", "NBP"],
  ["NBP", "KPT"], ["KPT", "MKG"], ["MKG", "KPT"], ["RGD", "GJP"],
];

const GOODS_CATALOG: Array<{ goods: string; weightT: number; basePrice: number }> = [
  { goods: "parboiled rice sacks", weightT: 2.0, basePrice: 2600 },
  { goods: "swarna paddy bags", weightT: 3.0, basePrice: 3400 },
  { goods: "40 crates tomato", weightT: 0.8, basePrice: 2100 },
  { goods: "fresh brinjal & okra", weightT: 1.2, basePrice: 2400 },
  { goods: "turmeric & ginger sacks", weightT: 1.8, basePrice: 3200 },
  { goods: "cement bags", weightT: 3.5, basePrice: 4100 },
  { goods: "fly-ash bricks", weightT: 4.0, basePrice: 4300 },
  { goods: "chana dal & pulses", weightT: 1.5, basePrice: 2500 },
  { goods: "dry fish & sea salt", weightT: 2.2, basePrice: 3500 },
  { goods: "fertiliser & urea bags", weightT: 3.2, basePrice: 3900 },
  { goods: "edible oil tins", weightT: 1.4, basePrice: 2700 },
  { goods: "sal leaf plates & kendu", weightT: 1.0, basePrice: 2900 },
  { goods: "cashew & millet sacks", weightT: 1.6, basePrice: 3100 },
  { goods: "cotton bales", weightT: 2.5, basePrice: 4200 },
  { goods: "sponge iron pallets", weightT: 4.5, basePrice: 5800 },
  { goods: "coconut & banana bunches", weightT: 1.8, basePrice: 2800 },
];

const EXTRA_DRIVER_PROFILES: Array<{ name: string; reg: string; verified: boolean }> = [
  { name: "Santosh Nayak", reg: "OD 07 X 2104", verified: true },
  { name: "Deepak Panda", reg: "OD 15 X 5502", verified: true },
  { name: "Kailash Majhi", reg: "OD 10 X 6812", verified: false },
  { name: "Ramesh Parida", reg: "OD 09 X 3419", verified: true },
  { name: "Bibhuti Jena", reg: "OD 22 X 8841", verified: true },
  { name: "Srikant Sahoo", reg: "OD 11 X 1920", verified: true },
  { name: "Tapan Mallick", reg: "OD 21 X 4077", verified: false },
  { name: "Gopal Barik", reg: "OD 14 X 7632", verified: true },
  { name: "Narayan Patra", reg: "OD 19 X 3180", verified: true },
  { name: "Subash Sethi", reg: "OD 03 X 9045", verified: true },
  { name: "Chandan Biswal", reg: "OD 29 X 1172", verified: true },
  { name: "Hemant Meher", reg: "OD 17 X 6623", verified: true },
  { name: "Kuna Pradhan", reg: "OD 25 X 4820", verified: false },
  { name: "Lokanath Sahu", reg: "OD 08 X 5391", verified: true },
  { name: "Ajay Khuntia", reg: "OD 12 X 2750", verified: true },
];

const EXTRA_TRADER_NAMES = [
  "Utkal Paddy & Rice Mill",
  "Sambalpur Agro Mandi",
  "Balasore Coastal Marine",
  "Koraput Spice Collective",
  "Berhampur Silk & Grain",
  "Angul Builders Depot",
  "Baripada Forest Produce",
  "Kalahandi Farmers FPO",
  "Bargarh Krishi Kendra",
  "Jajpur Steel & Hardware",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function pad4(n: number): string {
  return String(n).padStart(4, "0");
}

export function buildExtraSyntheticDrivers(createdAtIso: string): Driver[] {
  return EXTRA_DRIVER_PROFILES.map((p, idx) => {
    const num = 6 + idx; // 06..20 -> 9000000006..9000000020
    const phone = `90000000${pad2(num)}`;
    return {
      id: `10000000-0000-0000-0000-0000000000${pad2(num)}`,
      phone,
      name: p.name,
      vehicle_reg: p.reg,
      vehicle_status: p.verified ? "verified" : "unverified",
      language: "or",
      no_show_count: idx % 7 === 0 ? 1 : 0,
      assisted_by: idx % 4 === 0 ? "District Truck Union Desk" : null,
      created_at: createdAtIso,
    };
  });
}

export function buildExtraSyntheticTraders(createdAtIso: string): Trader[] {
  return EXTRA_TRADER_NAMES.map((name, idx) => {
    const num = 6 + idx; // 06..15 -> 9000010006..9000010015
    const phone = `90000100${pad2(num)}`;
    return {
      id: `20000000-0000-0000-0000-0000000000${pad2(num)}`,
      phone,
      name: name || `Trader ${maskPhone(phone)}`,
      assisted_by: idx % 3 === 0 ? "e-NAM Mandi Helpdesk" : null,
      created_at: createdAtIso,
    };
  });
}

export function buildExtraSyntheticLoads(
  allTraderIds: string[],
  startShortId = 51,
  count = 190
): Load[] {
  const baseMs = Date.now();
  const out: Load[] = [];
  for (let i = 0; i < count; i += 1) {
    const shortId = startShortId + i;
    const [pickupHub, dropHub] =
      ODISHA_DISTRICT_CORRIDORS[i % ODISHA_DISTRICT_CORRIDORS.length];
    const item = GOODS_CATALOG[i % GOODS_CATALOG.length];
    const traderId = allTraderIds[i % allTraderIds.length];
    const priceJitter = ((i % 5) - 2) * 150;
    const pickupHours = 2 + (i % 10);
    const hasEwb = i % 3 === 0;

    out.push({
      id: `30000000-0000-0000-0000-00000000${pad4(shortId)}`,
      short_id: shortId,
      trader_id: traderId,
      pickup_hub: pickupHub,
      drop_hub: dropHub,
      goods: item.goods,
      weight_t: item.weightT,
      price_inr: Math.max(1200, item.basePrice + priceJitter),
      pickup_by: new Date(baseMs + pickupHours * 3_600_000).toISOString(),
      ewb_no: hasEwb ? `EWB-OD-${1010 + i}` : null,
      entry_mode: hasEwb ? "api" : "manual",
      status: "open",
      created_at: new Date(baseMs - (i + 1) * 180_000).toISOString(),
    });
  }
  return out;
}
