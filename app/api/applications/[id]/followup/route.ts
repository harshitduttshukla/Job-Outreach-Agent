import { NextRequest, NextResponse } from "next/server";
import { generateFollowUpEmail } from "@/lib/ai-client";
import { incrementFollowUp } from "@/lib/crm-engine";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    if (!body.anthropicKey || !body.application) {
      return NextResponse.json(
        { error: "Missing required fields: anthropicKey, application" },
        { status: 400 }
      );
    }

    const app = body.application;

    if (app.followUpCount >= 2) {
      return NextResponse.json(
        { error: "Maximum follow-ups (2) already sent for this application." },
        { status: 400 }
      );
    }

    if (app.status === "rejected") {
      return NextResponse.json(
        { error: "Cannot follow up on a rejected application." },
        { status: 400 }
      );
    }

    const followUpEmail = await generateFollowUpEmail({
      apiKey: body.anthropicKey,
      application: app,
    });

    const updatedApp = incrementFollowUp(app);

    return NextResponse.json({
      followUpEmail,
      application: { ...updatedApp, emailContent: followUpEmail },
      applicationId: id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
