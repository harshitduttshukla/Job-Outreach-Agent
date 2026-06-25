import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

// ─── Word-wrap helper ──────────────────────────────────────────────────────
function wrapText(
  text: string,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  fontSize: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  // Split on hard newlines first
  for (const paragraph of text.split(/\n+/)) {
    if (!paragraph.trim()) { lines.push(""); continue; }
    const words = paragraph.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) > maxWidth) {
        if (current) lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });

    const { title, abstract, domains, studentName } = body as {
      title?: string;
      abstract?: string;
      domains?: string[];
      studentName?: string;
    };

    if (!abstract?.trim()) {
      return NextResponse.json({ error: "Abstract text is required." }, { status: 400 });
    }

    // ── Create document ────────────────────────────────────────────────────
    const pdfDoc = await PDFDocument.create();

    // Embed standard fonts — these are built into the PDF spec,
    // NO external .afm files required (no ENOENT errors)
    const bold    = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const W = 595.28;   // A4 width  (pt)
    const H = 841.89;   // A4 height (pt)
    const ML = 60;      // left margin
    const MR = 60;      // right margin
    const MT = 60;      // top margin
    const MB = 60;      // bottom margin
    const contentW = W - ML - MR;

    const black  = rgb(0,    0,    0   );
    const grey   = rgb(0.33, 0.33, 0.33);
    const silver = rgb(0.80, 0.80, 0.80);

    // ── Page factory ───────────────────────────────────────────────────────
    function newPage() {
      const p = pdfDoc.addPage([W, H]);
      return { page: p, y: H - MT };
    }

    let { page, y } = newPage();

    // Helper: draw one line; returns new y
    function drawLine(
      text: string,
      x: number,
      curY: number,
      font: typeof bold,
      size: number,
      color = black,
      options: { align?: "center" | "left" } = {}
    ): number {
      let drawX = x;
      if (options.align === "center") {
        const w = font.widthOfTextAtSize(text, size);
        drawX = (W - w) / 2;
      }
      page.drawText(text, { x: drawX, y: curY, size, font, color });
      return curY - size * 1.35;
    }

    // Helper: draw wrapped body text; handles page overflow
    function drawBody(
      text: string,
      curY: number,
      font: typeof regular,
      size: number,
      lineHeight = size * 1.55,
      color = black
    ): number {
      const lines = wrapText(text, font, size, contentW);
      for (const line of lines) {
        if (curY - size < MB) {
          ({ page, y: curY } = newPage());
        }
        if (line.trim()) {
          page.drawText(line, { x: ML, y: curY, size, font, color });
        }
        curY -= lineHeight;
      }
      return curY;
    }

    // ── Header: "PROJECT PROPOSAL ABSTRACT" ───────────────────────────────
    y = drawLine("PROJECT PROPOSAL ABSTRACT", ML, y, bold, 10, grey, { align: "center" });
    y -= 6;

    // ── Title ──────────────────────────────────────────────────────────────
    const titleText = title?.trim() || "Research Project Proposal";
    // Wrap title if long
    const titleLines = wrapText(titleText, bold, 16, contentW);
    for (const tl of titleLines) {
      y = drawLine(tl, ML, y, bold, 16, black, { align: "center" });
    }
    y -= 4;

    // ── Domains ────────────────────────────────────────────────────────────
    if (domains?.length) {
      y = drawLine(`Domain: ${domains.join("  |  ")}`, ML, y, regular, 10, grey, { align: "center" });
    }

    // ── Student name ───────────────────────────────────────────────────────
    if (studentName?.trim()) {
      y -= 2;
      y = drawLine(`Submitted by: ${studentName.trim()}`, ML, y, regular, 10, grey, { align: "center" });
    }

    y -= 14;

    // ── Divider line ───────────────────────────────────────────────────────
    page.drawLine({
      start: { x: ML,    y },
      end:   { x: W - MR, y },
      thickness: 0.5,
      color: silver,
    });
    y -= 18;

    // ── "Abstract" heading ─────────────────────────────────────────────────
    y = drawLine("Abstract", ML, y, bold, 13);
    y -= 6;

    // ── Abstract body ──────────────────────────────────────────────────────
    y = drawBody(abstract.trim(), y, regular, 11, 11 * 1.6);

    y -= 20;

    // ── Serialise ──────────────────────────────────────────────────────────
    const pdfBytes = await pdfDoc.save();
    const base64   = Buffer.from(pdfBytes).toString("base64");

    return NextResponse.json({ pdfBase64: base64 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "PDF generation failed";
    console.error("[generate-pdf]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
