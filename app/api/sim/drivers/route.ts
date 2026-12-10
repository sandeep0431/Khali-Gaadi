import { NextResponse } from "next/server";
import { dbRepo } from "@/lib/db";

export async function GET() {
  try {
    const drivers = await dbRepo.listDrivers();
    return NextResponse.json({ drivers });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load drivers" },
      { status: 500 }
    );
  }
}
