import { Hub } from "./types";

export const SEED_HUBS: Hub[] = [
  // Original 15 core corridor hubs
  { code: "BBSR", name_en: "Bhubaneswar", name_or: "ଭୁବନେଶ୍ୱର", aliases: ["bbsr", "bhubaneshwar", "bhubneswar", "bhubaneswar", "bhubaneswara", "ଭୁବନେଶ୍ୱର"], lat: 20.2961, lng: 85.8245 },
  { code: "CTC", name_en: "Cuttack", name_or: "କଟକ", aliases: ["ctc", "cuttak", "katak", "kataka", "cuttack", "କଟକ"], lat: 20.4625, lng: 85.883 },
  { code: "PURI", name_en: "Puri", name_or: "ପୁରୀ", aliases: ["puri", "shrikhetra", "ପୁରୀ"], lat: 19.8135, lng: 85.8312 },
  { code: "KHD", name_en: "Khurda", name_or: "ଖୋର୍ଦ୍ଧା", aliases: ["khd", "khordha", "khurda", "khorda", "ଖୋର୍ଦ୍ଧା"], lat: 20.182, lng: 85.618 },
  { code: "JJP", name_en: "Jajpur", name_or: "ଯାଜପୁର", aliases: ["jjp", "jajpur", "jajpur road", "vyasanagar", "ଯାଜପୁର"], lat: 20.85, lng: 86.33 },
  { code: "BLS", name_en: "Balasore", name_or: "ବାଲେଶ୍ୱର", aliases: ["bls", "baleswar", "baleshwar", "balasore", "ବାଲେଶ୍ୱର"], lat: 21.4934, lng: 86.9135 },
  { code: "BAM", name_en: "Berhampur", name_or: "ବ୍ରହ୍ମପୁର", aliases: ["bam", "brahmapur", "berhampur", "berhampore", "ganjam", "ବ୍ରହ୍ମପୁର"], lat: 19.315, lng: 84.7941 },
  { code: "ANG", name_en: "Angul", name_or: "ଅନୁଗୋଳ", aliases: ["ang", "anugul", "angul", "ଅନୁଗୋଳ"], lat: 20.84, lng: 85.1012 },
  { code: "DNK", name_en: "Dhenkanal", name_or: "ଢେଙ୍କାନାଳ", aliases: ["dnk", "dhenkanal", "ଢେଙ୍କାନାଳ"], lat: 20.6587, lng: 85.5981 },
  { code: "PRD", name_en: "Paradip", name_or: "ପାରାଦ୍ୱୀପ", aliases: ["prd", "paradeep", "paradip", "ପାରାଦ୍ୱୀପ"], lat: 20.3164, lng: 86.6085 },
  { code: "KDP", name_en: "Kendrapara", name_or: "କେନ୍ଦ୍ରାପଡ଼ା", aliases: ["kdp", "kendrapada", "kendrapara", "କେନ୍ଦ୍ରାପଡ଼ା"], lat: 20.5, lng: 86.42 },
  { code: "BHD", name_en: "Bhadrak", name_or: "ଭଦ୍ରକ", aliases: ["bhd", "bhadrak", "ଭଦ୍ରକ"], lat: 21.0583, lng: 86.495 },
  { code: "SBP", name_en: "Sambalpur", name_or: "ସମ୍ବଲପୁର", aliases: ["sbp", "sambalpur", "ସମ୍ବଲପୁର"], lat: 21.4669, lng: 83.9812 },
  { code: "RKL", name_en: "Rourkela", name_or: "ରାଉରକେଲା", aliases: ["rkl", "rourkela", "ରାଉରକେଲା"], lat: 22.2604, lng: 84.8536 },
  { code: "NYG", name_en: "Nayagarh", name_or: "ନୟାଗଡ଼", aliases: ["nyg", "nayagarh", "ନୟାଗଡ଼"], lat: 20.129, lng: 85.0956 },

  // Remaining Odisha districts
  { code: "BGH", name_en: "Bargarh", name_or: "ବରଗଡ଼", aliases: ["bgh", "bargarh", "baragarh", "ବରଗଡ଼"], lat: 21.335, lng: 83.6194 },
  { code: "BLG", name_en: "Balangir", name_or: "ବଲାଙ୍ଗୀର", aliases: ["blg", "balangir", "bolangir", "ବଲାଙ୍ଗୀର"], lat: 20.7011, lng: 83.4846 },
  { code: "BDH", name_en: "Boudh", name_or: "ବୌଦ୍ଧ", aliases: ["bdh", "boudh", "baudh", "ବୌଦ୍ଧ"], lat: 20.8375, lng: 84.3266 },
  { code: "DGR", name_en: "Deogarh", name_or: "ଦେବଗଡ଼", aliases: ["dgr", "deogarh", "debagarh", "ଦେବଗଡ଼"], lat: 21.5376, lng: 84.7336 },
  { code: "GJP", name_en: "Gajapati (Paralakhemundi)", name_or: "ଗଜପତି", aliases: ["gjp", "gajapati", "paralakhemundi", "parlakhemundi", "ଗଜପତି", "ପାରଳାଖେମୁଣ୍ଡି"], lat: 18.7793, lng: 84.0937 },
  { code: "JTS", name_en: "Jagatsinghpur", name_or: "ଜଗତସିଂହପୁର", aliases: ["jts", "jagatsinghpur", "ଜଗତସିଂହପୁର"], lat: 20.2547, lng: 86.1711 },
  { code: "JSG", name_en: "Jharsuguda", name_or: "ଝାରସୁଗୁଡ଼ା", aliases: ["jsg", "jharsuguda", "ଝାରସୁଗୁଡ଼ା"], lat: 21.8554, lng: 84.0062 },
  { code: "KLH", name_en: "Kalahandi (Bhawanipatna)", name_or: "କଳାହାଣ୍ଡି", aliases: ["klh", "kalahandi", "bhawanipatna", "କଳାହାଣ୍ଡି", "ଭବାନୀପାଟଣା"], lat: 19.9073, lng: 83.1649 },
  { code: "KDM", name_en: "Kandhamal (Phulbani)", name_or: "କନ୍ଧମାଳ", aliases: ["kdm", "kandhamal", "phulbani", "କନ୍ଧମାଳ", "ଫୁଲବାଣୀ"], lat: 20.4792, lng: 84.2336 },
  { code: "KJR", name_en: "Keonjhar", name_or: "କେନ୍ଦୁଝର", aliases: ["kjr", "keonjhar", "kendujhar", "କେନ୍ଦୁଝର"], lat: 21.6289, lng: 85.5817 },
  { code: "KPT", name_en: "Koraput", name_or: "କୋରାପୁଟ", aliases: ["kpt", "koraput", "jeypore", "କୋରାପୁଟ"], lat: 18.8135, lng: 82.7123 },
  { code: "MKG", name_en: "Malkangiri", name_or: "ମାଲକାନଗିରି", aliases: ["mkg", "malkangiri", "ମାଲକାନଗିରି"], lat: 18.3476, lng: 81.8834 },
  { code: "MBJ", name_en: "Mayurbhanj (Baripada)", name_or: "ମୟୂରଭଞ୍ଜ", aliases: ["mbj", "mayurbhanj", "baripada", "ମୟୂରଭଞ୍ଜ", "ବାରିପଦା"], lat: 21.9317, lng: 86.7465 },
  { code: "NBP", name_en: "Nabarangpur", name_or: "ନବରଙ୍ଗପୁର", aliases: ["nbp", "nabarangpur", "nawarangpur", "ନବରଙ୍ଗପୁର"], lat: 19.2311, lng: 82.5484 },
  { code: "NPD", name_en: "Nuapada", name_or: "ନୂଆପଡ଼ା", aliases: ["npd", "nuapada", "ନୂଆପଡ଼ା"], lat: 20.808, lng: 82.536 },
  { code: "RGD", name_en: "Rayagada", name_or: "ରାୟଗଡ଼ା", aliases: ["rgd", "rayagada", "ରାୟଗଡ଼ା"], lat: 19.1712, lng: 83.4163 },
  { code: "SNP", name_en: "Sonepur", name_or: "ସୁବର୍ଣ୍ଣପୁର", aliases: ["snp", "sonepur", "subarnapur", "ସୁବର୍ଣ୍ଣପୁର", "ସୋନପୁର"], lat: 20.8333, lng: 83.9167 },
  { code: "SNG", name_en: "Sundargarh", name_or: "ସୁନ୍ଦରଗଡ଼", aliases: ["sng", "sundargarh", "ସୁନ୍ଦରଗଡ଼"], lat: 22.1167, lng: 84.0306 },
];

export interface SyntheticEwayBill {
  ewbNo: string;
  fromHub: string;
  fromPlace: string;
  toHub: string;
  toPlace: string;
  goods: string;
  weightKg: number;
  suggestedPriceInr: number;
  validUpto: string;
}

export const SYNTHETIC_EWAY_BILLS: Record<string, SyntheticEwayBill> = {
  "EWB-OD-1001": {
    ewbNo: "EWB-OD-1001",
    fromHub: "CTC",
    fromPlace: "Malgodown, Cuttack",
    toHub: "BBSR",
    toPlace: "Aiginia Mandi, Bhubaneswar",
    goods: "parboiled rice",
    weightKg: 2000,
    suggestedPriceInr: 2600,
    validUpto: "2026-12-31T20:00:00+05:30",
  },
  "EWB-OD-1002": {
    ewbNo: "EWB-OD-1002",
    fromHub: "CTC",
    fromPlace: "Jagatpur Industrial Estate, Cuttack",
    toHub: "KHD",
    toPlace: "Jatni Road, Khurda",
    goods: "2 t rice bags",
    weightKg: 2000,
    suggestedPriceInr: 3200,
    validUpto: "2026-12-31T22:00:00+05:30",
  },
  "EWB-OD-1003": {
    ewbNo: "EWB-OD-1003",
    fromHub: "JJP",
    fromPlace: "Jajpur Road",
    toHub: "CTC",
    toPlace: "Link Road, Cuttack",
    goods: "cement bags",
    weightKg: 3000,
    suggestedPriceInr: 4100,
    validUpto: "2026-12-31T19:00:00+05:30",
  },
  "EWB-OD-1004": {
    ewbNo: "EWB-OD-1004",
    fromHub: "PURI",
    fromPlace: "Pipili Mandi, Puri",
    toHub: "BBSR",
    toPlace: "Unit 1 Market, Bhubaneswar",
    goods: "40 crates tomato",
    weightKg: 800,
    suggestedPriceInr: 2100,
    validUpto: "2026-12-31T18:00:00+05:30",
  },
  "EWB-OD-1005": {
    ewbNo: "EWB-OD-1005",
    fromHub: "BLS",
    fromPlace: "Remuna Golai, Balasore",
    toHub: "BHD",
    toPlace: "Charampa, Bhadrak",
    goods: "dry fish & salt",
    weightKg: 2500,
    suggestedPriceInr: 3500,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1006": {
    ewbNo: "EWB-OD-1006",
    fromHub: "BGH",
    fromPlace: "Attabira Mandi, Bargarh",
    toHub: "SBP",
    toPlace: "Ainthapali, Sambalpur",
    goods: "swarna paddy sacks",
    weightKg: 4000,
    suggestedPriceInr: 4800,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1007": {
    ewbNo: "EWB-OD-1007",
    fromHub: "KPT",
    fromPlace: "Jeypore Mandi, Koraput",
    toHub: "RGD",
    toPlace: "Rayagada Market Yard",
    goods: "ginger & turmeric bags",
    weightKg: 2200,
    suggestedPriceInr: 5200,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1008": {
    ewbNo: "EWB-OD-1008",
    fromHub: "KJR",
    fromPlace: "Barbil Road, Keonjhar",
    toHub: "JJP",
    toPlace: "Kalinganagar, Jajpur",
    goods: "sponge iron pallets",
    weightKg: 5000,
    suggestedPriceInr: 6900,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1009": {
    ewbNo: "EWB-OD-1009",
    fromHub: "ANG",
    fromPlace: "Talcher Industrial Area, Angul",
    toHub: "DNK",
    toPlace: "Dhenkanal Market Yard",
    goods: "fly-ash bricks",
    weightKg: 4000,
    suggestedPriceInr: 4200,
    validUpto: "2026-12-31T20:30:00+05:30",
  },
  "EWB-OD-1010": {
    ewbNo: "EWB-OD-1010",
    fromHub: "PRD",
    fromPlace: "Paradip Port Gate, Jagatsinghpur",
    toHub: "CTC",
    toPlace: "Malgodown, Cuttack",
    goods: "fertiliser & urea bags",
    weightKg: 3500,
    suggestedPriceInr: 4400,
    validUpto: "2026-12-31T22:00:00+05:30",
  },
  "EWB-OD-1011": {
    ewbNo: "EWB-OD-1011",
    fromHub: "BAM",
    fromPlace: "Bada Bazar, Berhampur",
    toHub: "BBSR",
    toPlace: "Mancheswar Industrial Estate, Bhubaneswar",
    goods: "cashew & millet sacks",
    weightKg: 1800,
    suggestedPriceInr: 4900,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1012": {
    ewbNo: "EWB-OD-1012",
    fromHub: "BLG",
    fromPlace: "Kantabanji Mandi, Balangir",
    toHub: "KLH",
    toPlace: "Bhawanipatna Krishi Yard, Kalahandi",
    goods: "cotton bales",
    weightKg: 2500,
    suggestedPriceInr: 4500,
    validUpto: "2026-12-31T21:30:00+05:30",
  },
  "EWB-OD-1013": {
    ewbNo: "EWB-OD-1013",
    fromHub: "SBP",
    fromPlace: "Bareipali Mandi, Sambalpur",
    toHub: "JSG",
    toPlace: "Sarbahal Market, Jharsuguda",
    goods: "parboiled rice sacks",
    weightKg: 3000,
    suggestedPriceInr: 3600,
    validUpto: "2026-12-31T20:00:00+05:30",
  },
  "EWB-OD-1014": {
    ewbNo: "EWB-OD-1014",
    fromHub: "RKL",
    fromPlace: "Kalunga Industrial Estate, Rourkela",
    toHub: "SNG",
    toPlace: "Sundargarh Town Depot",
    goods: "steel TMT bars",
    weightKg: 4500,
    suggestedPriceInr: 5100,
    validUpto: "2026-12-31T22:00:00+05:30",
  },
  "EWB-OD-1015": {
    ewbNo: "EWB-OD-1015",
    fromHub: "MBJ",
    fromPlace: "Takhatpur Mandi, Baripada",
    toHub: "BLS",
    toPlace: "Station Bazar, Balasore",
    goods: "sal leaf plates & kendu",
    weightKg: 1200,
    suggestedPriceInr: 2900,
    validUpto: "2026-12-31T19:30:00+05:30",
  },
  "EWB-OD-1016": {
    ewbNo: "EWB-OD-1016",
    fromHub: "NYG",
    fromPlace: "Odagaon Mandi, Nayagarh",
    toHub: "BBSR",
    toPlace: "Unit 4 Market, Bhubaneswar",
    goods: "chana dal & pulses",
    weightKg: 1600,
    suggestedPriceInr: 2700,
    validUpto: "2026-12-31T20:00:00+05:30",
  },
  "EWB-OD-1017": {
    ewbNo: "EWB-OD-1017",
    fromHub: "KDM",
    fromPlace: "Phulbani Spice Yard, Kandhamal",
    toHub: "BDH",
    toPlace: "Boudh Town Mandi",
    goods: "turmeric & ginger sacks",
    weightKg: 2000,
    suggestedPriceInr: 3800,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1018": {
    ewbNo: "EWB-OD-1018",
    fromHub: "NPD",
    fromPlace: "Khariar Road Mandi, Nuapada",
    toHub: "BGH",
    toPlace: "Padampur Road, Bargarh",
    goods: "swarna paddy bags",
    weightKg: 3500,
    suggestedPriceInr: 4300,
    validUpto: "2026-12-31T21:00:00+05:30",
  },
  "EWB-OD-1019": {
    ewbNo: "EWB-OD-1019",
    fromHub: "KDP",
    fromPlace: "Tinimuhani, Kendrapara",
    toHub: "CTC",
    toPlace: "Chhatra Bazar, Cuttack",
    goods: "coconut & banana bunches",
    weightKg: 1800,
    suggestedPriceInr: 2800,
    validUpto: "2026-12-31T19:00:00+05:30",
  },
  "EWB-OD-1020": {
    ewbNo: "EWB-OD-1020",
    fromHub: "GJP",
    fromPlace: "Paralakhemundi Mandi, Gajapati",
    toHub: "BAM",
    toPlace: "Gosaninuagaon, Berhampur",
    goods: "fresh brinjal & okra",
    weightKg: 1400,
    suggestedPriceInr: 3300,
    validUpto: "2026-12-31T20:00:00+05:30",
  },
};

export function normalizeEwbNo(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (/^\d{4}$/.test(clean)) return `EWB-OD-${clean}`;
  if (/^EWBOD\d{4}$/.test(clean)) return `EWB-OD-${clean.slice(-4)}`;
  return clean;
}

export interface SyntheticVahanRecord {
  regNo: string;
  ownerName: string;
  vehicleClass: string;
  capacityKg: number;
  fitnessValidUpto: string;
  status: "verified" | "unverified";
}

export const SYNTHETIC_VAHAN_RECORDS: Record<string, SyntheticVahanRecord> = {
  OD05X1234: {
    regNo: "OD 05 X 1234",
    ownerName: "Raju Behera",
    vehicleClass: "Goods Carrier (LCV)",
    capacityKg: 3500,
    fitnessValidUpto: "2027-08-15",
    status: "verified",
  },
  OD02X4521: {
    regNo: "OD 02 X 4521",
    ownerName: "Sukanta Swain",
    vehicleClass: "Goods Carrier (Mini Truck)",
    capacityKg: 2500,
    fitnessValidUpto: "2027-04-10",
    status: "verified",
  },
  OD04X9910: {
    regNo: "OD 04 X 9910",
    ownerName: "Pradip Mohanty",
    vehicleClass: "Goods Carrier (LCV)",
    capacityKg: 4000,
    fitnessValidUpto: "2027-11-20",
    status: "verified",
  },
  OD01X3309: {
    regNo: "OD 01 X 3309",
    ownerName: "Bikash Das",
    vehicleClass: "Goods Carrier (LCV)",
    capacityKg: 3000,
    fitnessValidUpto: "2027-06-01",
    status: "verified",
  },
};
