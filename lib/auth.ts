import { cookies } from "next/headers";

export const OPS_COOKIE_NAME = "kg_ops_session";

export function getOpsPasscode(): string {
  return process.env.OPS_PASSCODE?.trim() || "khali2026";
}

function getSigningSecret(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || `${getOpsPasscode()}-kg-ops-secret`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function signPayload(payloadB64: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

export async function createOpsToken(actor = "coordinator"): Promise<string> {
  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(
    enc.encode(JSON.stringify({ actor, iat: Date.now() }))
  );
  const sig = await signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verifyOpsToken(
  token: string | undefined | null
): Promise<{ actor: string } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  try {
    const expected = await signPayload(payloadB64);
    if (sig.length !== expected.length) return null;
    let diff = 0;
    for (let i = 0; i < sig.length; i += 1) {
      diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    if (diff !== 0) return null;
    const json = new TextDecoder().decode(fromBase64Url(payloadB64));
    const parsed = JSON.parse(json) as { actor?: string };
    return { actor: parsed.actor || "coordinator" };
  } catch {
    return null;
  }
}

export async function getOpsSession(): Promise<{ actor: string } | null> {
  const store = await cookies();
  return verifyOpsToken(store.get(OPS_COOKIE_NAME)?.value);
}
