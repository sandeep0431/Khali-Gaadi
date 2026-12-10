import { GoogleGenAI, Type } from "@google/genai";
import { Hub } from "./types";

export interface ExtractedRoute {
  origin: string;
  destination: string;
  confidence: "high" | "low";
  provider: "gemini";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Gemini timeout after ${ms}ms`)), ms)
    ),
  ]);
}

export async function extractRoute(
  transcript: string,
  hubs: Hub[]
): Promise<ExtractedRoute | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || !transcript.trim()) return null;

  const codes = hubs.map((h) => h.code);
  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  const prompt = `A truck driver in Odisha said this (Odia, may be transcribed imperfectly):
"${transcript}"
Find where the driver is now (origin) and where they are going (destination).
In Odia, "<place> ru" or "<place> ରୁ" means "from <place>".
Only use these hubs: ${hubs.map((h) => `${h.code}=${h.name_en}/${h.name_or ?? ""}`).join(", ")}.
If you are unsure of either place, set confidence to "low".`;

  try {
    const res = await withTimeout(
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              origin: { type: Type.STRING, enum: codes },
              destination: { type: Type.STRING, enum: codes },
              confidence: { type: Type.STRING, enum: ["high", "low"] },
            },
            required: ["origin", "destination", "confidence"],
          },
        },
      }),
      8_000
    );

    const out = JSON.parse(res.text ?? "{}") as {
      origin?: string;
      destination?: string;
      confidence?: "high" | "low";
    };

    if (
      out.confidence !== "high" ||
      !out.origin ||
      !out.destination ||
      out.origin === out.destination ||
      !codes.includes(out.origin) ||
      !codes.includes(out.destination)
    ) {
      return null;
    }

    return {
      origin: out.origin,
      destination: out.destination,
      confidence: "high",
      provider: "gemini",
    };
  } catch {
    return null;
  }
}
