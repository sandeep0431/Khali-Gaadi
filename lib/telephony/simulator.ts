import { dbRepo } from "../db";
import type { Telephony } from "./index";

export const simulator: Telephony = {
  async sendSms(to: string, body: string, matchId?: string) {
    await dbRepo.insertMessage({
      direction: "out",
      phone: to,
      body,
      match_id: matchId ?? null,
    });
  },
};
