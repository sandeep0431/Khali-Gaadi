import { NextResponse } from "next/server";
import { SYNTHETIC_EWAY_BILLS } from "@/lib/seed-data";

export async function GET() {
  return NextResponse.json({
    bills: Object.values(SYNTHETIC_EWAY_BILLS),
  });
}
