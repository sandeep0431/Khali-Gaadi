import { GoogleGenAI } from "@google/genai";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms)
    ),
  ]);
}

async function transcribeWithGeminiFallback(audio: Blob): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const arrayBuffer = await audio.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = audio.type || "audio/webm";
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const res = await withTimeout(
      ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Audio,
                },
              },
              {
                text: "Transcribe this short Odia or Indian English voice note from a truck driver stating their current location and destination. Return only the spoken transcript text, or empty string if silent/unintelligible.",
              },
            ],
          },
        ],
      }),
      10_000
    );

    const text = res.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export interface SttResult {
  transcript: string | null;
  provider: "sarvam" | "gemini" | "none";
}

export async function transcribe(audio: Blob): Promise<SttResult> {
  const sarvamKey = process.env.SARVAM_API_KEY?.trim();

  if (sarvamKey) {
    try {
      const form = new FormData();
      const t = (audio.type || "").toLowerCase();
      const ext = t.includes("wav")
        ? "wav"
        : t.includes("mp4") || t.includes("m4a")
          ? "mp4"
          : t.includes("ogg")
            ? "ogg"
            : "webm";
      form.append("file", audio, `note.${ext}`);
      form.append("model", process.env.SARVAM_STT_MODEL?.trim() || "saaras:v4");
      form.append("language_code", "od-IN");
      form.append("mode", "transcribe");

      const res = await fetch("https://api.sarvam.ai/speech-to-text", {
        method: "POST",
        headers: { "api-subscription-key": sarvamKey },
        body: form,
        signal: AbortSignal.timeout(10_000),
      });

      if (res.ok) {
        const data = (await res.json()) as { transcript?: string };
        const text = data.transcript?.trim();
        if (text) {
          return { transcript: text, provider: "sarvam" };
        }
      }
    } catch {
      // Fall through to single Gemini audio retry
    }
  }

  const geminiText = await transcribeWithGeminiFallback(audio);
  if (geminiText) {
    return { transcript: geminiText, provider: "gemini" };
  }

  return { transcript: null, provider: "none" };
}
