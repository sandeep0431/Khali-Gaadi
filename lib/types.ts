export type VehicleStatus = "verified" | "unverified";
export type LanguageCode = "or" | "en" | "hi";
export type LoadStatus = "open" | "matched" | "assigned" | "delivered";
export type RequestStatus = "waiting" | "matched" | "needs_help" | "expired";
export type MatchStatus =
  | "offered"
  | "pending_approval"
  | "accepted"
  | "declined"
  | "expired"
  | "contacts_revealed"
  | "completed"
  | "no_show"
  | "cancelled";

export interface Hub {
  code: string;
  name_en: string;
  name_or: string | null;
  aliases: string[];
  lat: number;
  lng: number;
}

export interface Driver {
  id: string;
  phone: string;
  name: string | null;
  vehicle_reg: string | null;
  vehicle_status: VehicleStatus;
  language: string;
  no_show_count: number;
  assisted_by: string | null;
  created_at: string;
}

export interface ConsentRecord {
  id: string;
  phone_hash: string;
  purpose: string;
  channel: "ivr" | "sms" | "assisted";
  granted_at: string;
  withdrawn_at: string | null;
}

export interface Trader {
  id: string;
  phone: string;
  name: string | null;
  assisted_by: string | null;
  created_at: string;
}

export interface Load {
  id: string;
  short_id: number;
  trader_id: string;
  pickup_hub: string;
  drop_hub: string;
  goods: string;
  weight_t: number;
  price_inr: number | null;
  pickup_by: string | null;
  ewb_no: string | null;
  entry_mode: "api" | "manual";
  status: LoadStatus;
  created_at: string;
}

export interface DriverRequest {
  id: string;
  driver_id: string;
  origin_hub: string | null;
  dest_hub: string | null;
  transcript: string | null;
  extraction: Record<string, unknown> | null;
  source: "voice" | "sms" | "ops";
  status: RequestStatus;
  created_at: string;
}

export interface Match {
  id: string;
  short_id: number;
  request_id: string;
  driver_id: string;
  load_id: string;
  score_km: number;
  status: MatchStatus;
  offered_at: string;
  responded_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
}

export interface Message {
  id: string;
  direction: "in" | "out";
  phone: string;
  body: string;
  provider_msg_id: string | null;
  match_id: string | null;
  created_at: string;
}

export interface AuditEvent {
  id: number;
  at: string;
  actor: string;
  entity: string;
  entity_id: string | null;
  action: string;
  old_status: string | null;
  new_status: string | null;
  detail: Record<string, unknown> | null;
}

export interface FindLoadResult {
  load_id: string;
  pickup_km: number;
  drop_km: number;
  score_km: number;
}

export interface OpsMatchRow {
  id: string;
  short_id: number;
  status: MatchStatus;
  score_km: number;
  offered_at: string;
  responded_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  driver: {
    id: string;
    name: string | null;
    phone: string;
    masked_phone: string;
    vehicle_reg: string | null;
    vehicle_status: VehicleStatus;
    no_show_count: number;
    assisted_by: string | null;
  } | null;
  request: {
    id: string;
    origin_hub: string | null;
    dest_hub: string | null;
    transcript: string | null;
    extraction: Record<string, unknown> | null;
    source: string;
    status: RequestStatus;
  } | null;
  load: {
    id: string;
    short_id: number;
    pickup_hub: string;
    drop_hub: string;
    goods: string;
    weight_t: number;
    price_inr: number | null;
    pickup_by: string | null;
    ewb_no: string | null;
    entry_mode: string;
    status: LoadStatus;
  } | null;
  trader: {
    id: string;
    name: string | null;
    phone: string;
    masked_phone: string;
    assisted_by: string | null;
  } | null;
}
