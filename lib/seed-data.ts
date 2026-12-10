import { Hub } from "./types";

export const SEED_HUBS: Hub[] = [
  { code: "BBSR", name_en: "Bhubaneswar", name_or: "ଭୁବନେଶ୍ୱର", aliases: ["bbsr", "bhubaneshwar", "bhubneswar", "bhubaneswar", "bhubaneswara", "ଭୁବନେଶ୍ୱର"], lat: 20.2961, lng: 85.8245 },
  { code: "CTC", name_en: "Cuttack", name_or: "କଟକ", aliases: ["ctc", "cuttak", "katak", "kataka", "cuttack", "କଟକ"], lat: 20.4625, lng: 85.883 },
  { code: "PURI", name_en: "Puri", name_or: "ପୁରୀ", aliases: ["puri", "shrikhetra", "ପୁରୀ"], lat: 19.8135, lng: 85.8312 },
  { code: "KHD", name_en: "Khurda", name_or: "ଖୋର୍ଦ୍ଧା", aliases: ["khd", "khordha", "khurda", "khorda", "ଖୋର୍ଦ୍ଧା"], lat: 20.182, lng: 85.618 },
  { code: "JJP", name_en: "Jajpur", name_or: "ଯାଜପୁର", aliases: ["jjp", "jajpur", "jajpur road", "vyasanagar", "ଯାଜପୁର"], lat: 20.85, lng: 86.33 },
  { code: "BLS", name_en: "Balasore", name_or: "ବାଲେଶ୍ୱର", aliases: ["bls", "baleswar", "baleshwar", "balasore", "ବାଲେଶ୍ୱର"], lat: 21.4934, lng: 86.9135 },
  { code: "BAM", name_en: "Berhampur", name_or: "ବ୍ରହ୍ମପୁର", aliases: ["bam", "brahmapur", "berhampur", "berhampore", "ବ୍ରହ୍ମପୁର"], lat: 19.315, lng: 84.7941 },
  { code: "ANG", name_en: "Angul", name_or: "ଅନୁଗୋଳ", aliases: ["ang", "anugul", "angul", "ଅନୁଗୋଳ"], lat: 20.84, lng: 85.1012 },
  { code: "DNK", name_en: "Dhenkanal", name_or: "ଢେଙ୍କାନାଳ", aliases: ["dnk", "dhenkanal", "ଢେଙ୍କାନାଳ"], lat: 20.6587, lng: 85.5981 },
  { code: "PRD", name_en: "Paradip", name_or: "ପାରାଦ୍ୱୀପ", aliases: ["prd", "paradeep", "paradip", "ପାରାଦ୍ୱୀପ"], lat: 20.3164, lng: 86.6085 },
  { code: "KDP", name_en: "Kendrapara", name_or: "କେନ୍ଦ୍ରାପଡ଼ା", aliases: ["kdp", "kendrapada", "kendrapara", "କେନ୍ଦ୍ରାପଡ଼ା"], lat: 20.5, lng: 86.42 },
  { code: "BHD", name_en: "Bhadrak", name_or: "ଭଦ୍ରକ", aliases: ["bhd", "bhadrak", "ଭଦ୍ରକ"], lat: 21.0583, lng: 86.495 },
  { code: "SBP", name_en: "Sambalpur", name_or: "ସମ୍ବଲପୁର", aliases: ["sbp", "sambalpur", "ସମ୍ବଲପୁର"], lat: 21.4669, lng: 83.9812 },
  { code: "RKL", name_en: "Rourkela", name_or: "ରାଉରକେଲା", aliases: ["rkl", "rourkela", "ରାଉରକେଲା"], lat: 22.2604, lng: 84.8536 },
  { code: "NYG", name_en: "Nayagarh", name_or: "ନୟାଗଡ଼", aliases: ["nyg", "nayagarh", "ନୟାଗଡ଼"], lat: 20.129, lng: 85.0956 },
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
};

export interface SyntheticVahanRecord {
  regNo: string;
  ownerName: string;
  vehicleClass: string;
  capacityKg: number;
  fitnessValidUpto: string;
  status: "verified" | "unverified";
}

export const SYNTHETIC_VAHAN_RECORDS: Record<string, SyntheticVahanRecord> = {
  "OD05X1234": {
    regNo: "OD 05 X 1234",
    ownerName: "Raju Behera",
    vehicleClass: "Goods Carrier (LCV)",
    capacityKg: 3500,
    fitnessValidUpto: "2027-08-15",
    status: "verified",
  },
  "OD02X4521": {
    regNo: "OD 02 X 4521",
    ownerName: "Sukanta Swain",
    vehicleClass: "Goods Carrier (Mini Truck)",
    capacityKg: 2500,
    fitnessValidUpto: "2027-04-10",
    status: "verified",
  },
  "OD04X9910": {
    regNo: "OD 04 X 9910",
    ownerName: "Pradip Mohanty",
    vehicleClass: "Goods Carrier (LCV)",
    capacityKg: 4000,
    fitnessValidUpto: "2027-11-20",
    status: "verified",
  },
  "OD01X3309": {
    regNo: "OD 01 X 3309",
    ownerName: "Bikash Das",
    vehicleClass: "Goods Carrier (LCV)",
    capacityKg: 3000,
    fitnessValidUpto: "2027-06-01",
    status: "verified",
  },
};
