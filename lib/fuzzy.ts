import { Hub } from "./types";

export interface RouteResult {
  origin: string;
  destination: string;
}

/**
 * Deterministic hub matching without AI.
 * Supports codes ("CTC-BBSR"), English names ("Cuttack to Bhubaneswar"),
 * Odia names ("କଟକ ରୁ ଭୁବନେଶ୍ୱର"), and spoken aliases ("cuttak", "bhubaneshwar").
 */
export function fuzzyRoute(text: string, hubs: Hub[]): RouteResult | null {
  if (!text || !text.trim()) return null;
  const raw = text.trim();
  const lower = raw.toLowerCase();

  // Check explicit separator forms first (e.g. "CTC-BBSR", "Cuttack - Bhubaneswar", "Cuttack to BBSR")
  const found: { code: string; pos: number; from: boolean }[] = [];

  for (const h of hubs) {
    const candidates = Array.from(
      new Set([
        h.code.toLowerCase(),
        h.name_en.toLowerCase(),
        ...(h.name_or ? [h.name_or] : []),
        ...h.aliases.map((a) => a.toLowerCase()),
      ])
    ).sort((a, b) => b.length - a.length);

    for (const name of candidates) {
      if (!name) continue;
      // Use word boundary check for ASCII tokens so short codes like "ang" don't match inside words
      const isAscii = /^[\x00-\x7F]+$/.test(name);
      let pos = -1;
      let matchLen = name.length;

      if (isAscii) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i");
        const m = re.exec(lower);
        if (m) {
          pos = m.index + (m[1]?.length ?? 0);
        }
      } else {
        pos = raw.indexOf(name);
      }

      if (pos >= 0) {
        const after = lower.slice(pos + matchLen, pos + matchLen + 8);
        const before = lower.slice(Math.max(0, pos - 6), pos);
        const hasFromMarker =
          /^\s*(ru|ରୁ|se|from|-|to|->)/.test(after) || /(from)\s*$/.test(before);
        found.push({ code: h.code, pos, from: hasFromMarker });
        break;
      }
    }
  }

  // Deduplicate by hub code keeping earliest position
  const uniqueByCode = new Map<string, { code: string; pos: number; from: boolean }>();
  for (const item of found) {
    const existing = uniqueByCode.get(item.code);
    if (!existing || item.pos < existing.pos) {
      uniqueByCode.set(item.code, item);
    }
  }

  const hits = Array.from(uniqueByCode.values());
  if (hits.length !== 2) return null;

  hits.sort((a, b) => a.pos - b.pos);
  const origin = hits.find((f) => f.from) ?? hits[0];
  const destination = hits.find((f) => f !== origin);
  if (!destination || origin.code === destination.code) return null;

  return { origin: origin.code, destination: destination.code };
}
