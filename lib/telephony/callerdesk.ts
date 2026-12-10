import { dbRepo } from "../db";
import type { Telephony } from "./index";

/**
 * Optional CallerDesk telephony adapter.
 * Real outbound SMS in India requires TRAI DLT sender ID and template registration,
 * so outbound SMS always persists to the local message log and forwards to CallerDesk
 * only when CALLERDESK_API_KEY is configured.
 */
export const callerdesk: Telephony = {
  async sendSms(to: string, body: string, matchId?: string) {
    await dbRepo.insertMessage({
      direction: "out",
      phone: to,
      body,
      match_id: matchId ?? null,
    });

    const apiKey = process.env.CALLERDESK_API_KEY?.trim();
    if (!apiKey) return;

    try {
      await fetch("https://app.callerdesk.io/api/sms/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({ to, message: body }),
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      // Non-fatal in prototype mode
    }
  },
};
