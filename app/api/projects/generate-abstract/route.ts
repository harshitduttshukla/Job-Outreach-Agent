import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@/lib/openrouter-client";
import type { ProjectIdea } from "@/types/crm";

export async function POST(req: NextRequest) {
  const { idea, domains, resumeText, anthropicKey }: {
    idea: ProjectIdea;
    domains: string[];
    resumeText?: string;
    anthropicKey: string;
  } = await req.json();

  if (!anthropicKey || !idea) {
    return NextResponse.json({ error: "Missing anthropicKey or idea." }, { status: 400 });
  }

  const ai = new Anthropic({ apiKey: anthropicKey });

  const msg = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 1500,
    messages: [{
      role: "user",
      content: `Write a formal project abstract for a research/project proposal.

PROJECT TITLE: ${idea.title}
DOMAINS: ${domains.join(", ")}
SUMMARY: ${idea.summary}
NOVELTY: ${idea.novelty}
INSPIRED BY: ${idea.inspiration}

${resumeText ? `STUDENT BACKGROUND (use to personalise the abstract):\n${resumeText.slice(0, 1000)}` : ""}

Write a formal abstract of 250-350 words structured as:
1. Background / Motivation (2-3 sentences) — why this problem matters
2. Objective (1-2 sentences) — what this project aims to do
3. Proposed Methodology (3-4 sentences) — how it will be done, tools/techniques
4. Expected Outcomes (2-3 sentences) — what will be produced and its impact
5. Conclusion (1 sentence) — summary statement

Requirements:
- Formal academic tone
- No bullet points — flowing prose only
- No em-dashes (—)
- Use passive voice where appropriate for academic style
- Do not mention specific student name (keep it general)

Return ONLY the abstract text (no title, no headings).`,
    }],
  });

  const abstract = (msg.content[0] as { text: string }).text.trim().replace(/[—–]/g, "-");
  return NextResponse.json({ abstract });
}
