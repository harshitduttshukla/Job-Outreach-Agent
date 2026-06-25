import { NextRequest, NextResponse } from "next/server";
import { generateOutreachEmail, type JobType } from "@/lib/ai-client";
import { createApplication } from "@/lib/crm-engine";
import type { GenerateEmailPayload } from "@/types/crm";

export async function POST(req: NextRequest) {
  try {
    const body: GenerateEmailPayload & { jobType?: JobType } = await req.json();

    if (!body.anthropicKey || !body.company || !body.role || !body.resumeText) {
      return NextResponse.json(
        { error: "Missing required fields: anthropicKey, company, role, resumeText" },
        { status: 400 }
      );
    }

    const emailContent = await generateOutreachEmail({
      apiKey: body.anthropicKey,
      resumeText: body.resumeText,
      company: body.company,
      role: body.role,
      contactName: body.contactName,
      jobDescription: body.jobDescription,
      jobType: body.jobType ?? "fulltime",
    });

    const application = createApplication({
      company: body.company,
      role: body.role,
      contactName: body.contactName,
      email: "",
      emailContent,
    });

    return NextResponse.json({ emailContent, application });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
