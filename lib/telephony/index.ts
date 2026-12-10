import { callerdesk } from "./callerdesk";
import { simulator } from "./simulator";

export interface Telephony {
  sendSms(to: string, body: string, matchId?: string): Promise<void>;
}

export function telephony(): Telephony {
  return process.env.TELEPHONY === "callerdesk" ? callerdesk : simulator;
}
