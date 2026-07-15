import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@/lib/openrouter-client";
import type { ProjectIdea } from "@/types/crm";

export async function POST(req: NextRequest) {
  const { domains, userAbstractInput, anthropicKey } = await req.json();

  if (!anthropicKey || !domains?.length) {
    return NextResponse.json({ error: "Missing anthropicKey or domains." }, { status: 400 });
  }

  const ai = new Anthropic({ apiKey: anthropicKey });

  const msg = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 1800,
    messages: [{
      role: "user",
      content: `You are a research project ideation assistant. Generate 4 original, feasible research project ideas in the specified domains.

DOMAINS: ${domains.join(", ")}
${userAbstractInput ? `USER'S EXISTING IDEA/ABSTRACT:\n${userAbstractInput}\n\nExtend or improve upon this idea.` : ""}

Rules:
- Each idea must be INSPIRED by real published research (cite the inspiration) but must be NEW and NOT a copy
- Ideas must be suitable for a college project or internship-level research
- Each idea must be implementable in 2-4 months
- Focus on practical applications, not purely theoretical
- Ideas should be achievable with standard compute resources
- Vary the ideas across different sub-areas of the domains

Return STRICT JSON array of exactly 4 ideas:
[
  {
    "title": "Concise project title (max 10 words)",
    "summary": "2-3 sentence description of what the project does and its significance",
    "inspiration": "Name of real paper or project that inspired this (author, year if known)",
    "novelty": "1 sentence: what makes this new compared to existing work"
  }
]

Return ONLY the JSON array.`,
    }],
  });

  const text = (msg.content[0] as { text: string }).text.trim().replace(/```json|```/g, "").trim();
  try {
    const ideas: ProjectIdea[] = JSON.parse(text);
    return NextResponse.json({ ideas });
  } catch {
    return NextResponse.json({ error: "Failed to parse ideas from AI response." }, { status: 500 });
  }
}
