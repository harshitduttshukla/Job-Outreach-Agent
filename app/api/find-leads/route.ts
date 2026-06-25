import { NextRequest, NextResponse } from "next/server";
import { findJobLeads, type JobType } from "@/lib/ai-client";

export async function POST(req: NextRequest) {
  try {
    const { resumeText, anthropicKey, tavilyKey, seenCompanies, jobType } = await req.json();

    if (!anthropicKey || !resumeText) {
      return NextResponse.json(
        { error: "Missing required fields: anthropicKey, resumeText" },
        { status: 400 }
      );
    }

    const result = await findJobLeads({
      apiKey: anthropicKey,
      resumeText,
      tavilyKey:     tavilyKey     || undefined,
      seenCompanies: seenCompanies || [],
      jobType:       (jobType as JobType) || "fulltime",
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
