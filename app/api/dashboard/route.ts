import { NextRequest, NextResponse } from "next/server";
import { buildDashboardOutput } from "@/lib/crm-engine";
import type { Application } from "@/types/crm";

export async function POST(req: NextRequest) {
  try {
    const { applications }: { applications: Application[] } = await req.json();

    if (!Array.isArray(applications)) {
      return NextResponse.json(
        { error: "applications must be an array" },
        { status: 400 }
      );
    }

    const output = buildDashboardOutput(applications);
    return NextResponse.json(output);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
