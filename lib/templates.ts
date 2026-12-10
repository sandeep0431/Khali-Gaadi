import { LanguageCode } from "./types";

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "XXXXXX";
  return `${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    return digits.slice(-10);
  }
  return digits;
}

export function formatShortTime(iso: string | null): string {
  if (!iso) return "today";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "today";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export type TemplateKey =
  | "consent"
  | "offer"
  | "trader_masked"
  | "reveal_driver"
  | "reveal_trader"
  | "fallback_route"
  | "no_load"
  | "no_show_trader"
  | "stopped";

export function renderTemplate(
  key: TemplateKey,
  lang: LanguageCode | string = "en",
  vars: Record<string, string | number> = {}
): string {
  const useOr = lang === "or";
  const s = (k: string) => String(vars[k] ?? "");

  switch (key) {
    case "consent":
      return useOr
        ? "ଆପଣଙ୍କ ରୁଟ୍ ଏବଂ ନମ୍ବର ଲୋଡ୍ ଖୋଜିବା ପାଇଁ ବ୍ୟବହାର ହେବ। ସହମତି ପାଇଁ 1 ଦବାନ୍ତୁ। ବନ୍ଦ କରିବାକୁ 9 ଦବାନ୍ତୁ।"
        : "We'll use your route and number to find loads. Press 1 to agree. Press 9 any time to stop.";
    case "offer":
      return useOr
        ? `ଲୋଡ୍ M${s("id")}: ${s("weight")} ${s("goods")}, ${s("from")} ରୁ ${s("to")}, ₹${s("price")}। ପିକଅପ୍ ${s("time")}। YES M${s("id")} କିମ୍ବା NO M${s("id")} ପଠାନ୍ତୁ`
        : `Load M${s("id")}: ${s("weight")} ${s("goods")}, ${s("from")} to ${s("to")}, ₹${s("price")}. Pickup by ${s("time")}. Reply YES M${s("id")} or NO M${s("id")}`;
    case "trader_masked":
      return `Truck found for your load L${s("id")}: driver ${s("masked")}. Waiting for confirmation.`;
    case "reveal_driver":
      return useOr
        ? `ନିଶ୍ଚିତ M${s("id")}। ${s("trader_name")} (${s("trader_phone")}) ଙ୍କୁ କଲ୍ କରନ୍ତୁ। ପିକଅପ୍ ${s("pickup_place")} ${s("time")}।`
        : `Confirmed M${s("id")}. Call ${s("trader_name")} at ${s("trader_phone")}. Pickup ${s("pickup_place")} by ${s("time")}.`;
    case "reveal_trader":
      return `Confirmed L${s("id")}. Driver ${s("driver_name")}, ${s("phone")}, truck ${s("reg_no")}.`;
    case "fallback_route":
      return useOr
        ? "ରୁଟ୍ ଶୁଣାଗଲା ନାହିଁ। FROM-TO ଲେଖି ପଠାନ୍ତୁ, ଯେପରି CTC-BBSR।"
        : "Couldn't hear the route. Reply FROM-TO, like CTC-BBSR.";
    case "no_load":
      return useOr
        ? "ଏହି ରୁଟ୍ ରେ ଏବେ ଲୋଡ୍ ନାହିଁ। 2 ଘଣ୍ଟା ମଧ୍ୟରେ ଲୋଡ୍ ଆସିଲେ SMS ପଠାଇବୁ।"
        : "No load on this route now. We'll SMS you if one comes in the next 2 hours.";
    case "no_show_trader":
      return `Truck didn't arrive. Finding another truck for your load L${s("id")}.`;
    case "stopped":
      return useOr
        ? "ଆପଣଙ୍କ ଡାଟା ଡିଲିଟ୍ ହୋଇଛି। ପୁଣି ଆରମ୍ଭ କରିବାକୁ ମିସ୍ଡ କଲ୍ ଦିଅନ୍ତୁ।"
        : "Your data is deleted. Give a missed call any time to start again.";
  }
}
