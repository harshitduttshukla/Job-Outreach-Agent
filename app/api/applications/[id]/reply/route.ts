import { NextRequest, NextResponse } from "next/server";
import { analyzeReply } from "@/lib/ai-client";
import { applyReplyClassification } from "@/lib/crm-engine";
import type { AnalyzeReplyPayload } from "@/types/crm";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body: AnalyzeReplyPayload & { application: unknown } = await req.json();

    if (!body.anthropicKey || !body.replyContent || !body.application) {
      return NextResponse.json(
        { error: "Missing required fields: anthropicKey, replyContent, application" },
        { status: 400 }
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const app = body.application as any;

    const analysis = await analyzeReply({
      apiKey: body.anthropicKey,
      replyContent: body.replyContent,
      company: app.company,
      role: app.role,
    });

    const updatedApp = applyReplyClassification(
      app,
      analysis.classification,
      body.replyContent
    );

    return NextResponse.json({
      application: updatedApp,
      analysis,
      applicationId: id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
