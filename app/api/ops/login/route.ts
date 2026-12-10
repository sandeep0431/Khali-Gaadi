import { NextResponse } from "next/server";
import { createOpsToken, getOpsPasscode, OPS_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { passcode?: string; actor?: string };
    const passcode = String(body.passcode ?? "").trim();
    const expected = getOpsPasscode();

    if (!passcode || passcode !== expected) {
      return NextResponse.json({ error: "Invalid passcode." }, { status: 401 });
    }

    const actor = String(body.actor ?? "coordinator").trim() || "coordinator";
    const token = await createOpsToken(actor);

    const res = NextResponse.json({ ok: true, actor });
    res.cookies.set(OPS_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Login failed." }, { status: 400 });
  }
}
