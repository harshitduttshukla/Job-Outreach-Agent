import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }

    const bytes  = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const name   = file.name.toLowerCase();

    let rawText = "";

    if (name.endsWith(".pdf")) {
      // pdf-parse v1 — no browser globals required, works in Node.js serverless
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require("pdf-parse") as (buf: Buffer) => Promise<{ text: string }>;
      const data = await pdfParse(buffer);
      rawText = data.text;
    } else if (name.endsWith(".docx") || name.endsWith(".doc")) {
      const mammoth = await import("mammoth");
      const result  = await mammoth.extractRawText({ buffer });
      rawText       = result.value;
    } else {
      rawText = buffer.toString("utf-8");
    }

    // Normalise whitespace
    const text = rawText
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]{3,}/g, "  ")
      .replace(/\n{4,}/g, "\n\n")
      .trim()
      .slice(0, 10_000);

    if (!text || text.length < 50) {
      return NextResponse.json(
        { error: "Could not extract readable text from this file. Try a different format or paste your resume text manually." },
        { status: 422 }
      );
    }

    return NextResponse.json({ text, filename: file.name, chars: text.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: `Parse failed: ${message}` }, { status: 500 });
  }
}
