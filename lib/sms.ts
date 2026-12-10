export type SmsCommand =
  | { cmd: "YES" | "NO" | "DONE" | "NOSHOW"; id: number }
  | { cmd: "STATUS" | "STOP" }
  | { cmd: "ROUTE"; text: string };

/**
 * Parse inbound SMS commands.
 * Case-insensitive, spaces and hyphens optional (e.g. "yes m123", "YESM123", "YES M-123").
 */
export function parseSms(text: string): SmsCommand {
  const s = text.trim().toUpperCase().replace(/\s+/g, " ");
  const m = s.match(/^(YES|NO|DONE|NOSHOW)\s?-?M?\s?-?(\d+)$/);
  if (m) {
    return {
      cmd: m[1] as "YES" | "NO" | "DONE" | "NOSHOW",
      id: Number(m[2]),
    };
  }
  if (s === "STATUS" || s === "STOP") {
    return { cmd: s };
  }
  return { cmd: "ROUTE", text: text.trim() };
}
