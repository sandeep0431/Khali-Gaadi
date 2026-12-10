import { NextResponse } from "next/server";
import { dbRepo } from "@/lib/db";

export async function GET() {
  try {
    const pingedAt = await dbRepo.touchKeepAlive();
    return NextResponse.json({ ok: true, pingedAt, mode: dbRepo.mode() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Keep-alive failed" },
      { status: 500 }
    );
  }
}
