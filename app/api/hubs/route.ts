import { NextResponse } from "next/server";
import { dbRepo } from "@/lib/db";

export async function GET() {
  try {
    const hubs = await dbRepo.getHubs();
    return NextResponse.json({ hubs });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch hubs" },
      { status: 500 }
    );
  }
}
