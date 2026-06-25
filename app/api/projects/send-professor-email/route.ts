import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import type { Professor } from "@/types/crm";

export async function POST(req: NextRequest) {
  try {
    const {
      professor,
      senderEmail,
      appPassword,
      resumeBase64,
      resumeFilename,
      abstractPdfBase64,
      projectTitle,
    }: {
      professor: Professor;
      senderEmail: string;
      appPassword: string;
      resumeBase64?: string;
      resumeFilename?: string;
      abstractPdfBase64?: string;
      projectTitle?: string;
    } = await req.json();

    if (!senderEmail || !appPassword) {
      return NextResponse.json({ error: "Gmail credentials required." }, { status: 400 });
    }
    if (!professor.email) {
      return NextResponse.json({ error: "Professor email is missing." }, { status: 400 });
    }
    if (!professor.emailContent) {
      return NextResponse.json({ error: "Email content is missing." }, { status: 400 });
    }

    // Parse subject + body
    const lines = professor.emailContent.split("\n");
    const subjectLine = lines.find(l => l.toLowerCase().startsWith("subject:"));
    const subject = subjectLine
      ? subjectLine.replace(/^subject:\s*/i, "").trim()
      : `Research Collaboration Request - ${projectTitle ?? "Project"}`;
    const bodyLines = lines.filter(l => l !== subjectLine);
    const bodyText = bodyLines.join("\n").trim();

    const bodyHtml = `
      <div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.7;color:#222;max-width:600px;">
        ${bodyText.split("\n").map(l =>
          l.trim() === "" ? "<br/>" : `<p style="margin:0 0 6px 0">${l}</p>`
        ).join("")}
      </div>`;

    const attachments: nodemailer.SendMailOptions["attachments"] = [];

    if (abstractPdfBase64) {
      attachments.push({
        filename: `${(projectTitle ?? "Project").replace(/\s+/g, "_")}_Abstract.pdf`,
        content: Buffer.from(abstractPdfBase64, "base64"),
        contentType: "application/pdf",
      });
    }

    if (resumeBase64 && resumeFilename) {
      attachments.push({
        filename: resumeFilename,
        content: Buffer.from(resumeBase64, "base64"),
      });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: senderEmail, pass: appPassword },
    });

    const info = await transporter.sendMail({
      from: `"${senderEmail.split("@")[0]}" <${senderEmail}>`,
      to: professor.email,
      subject,
      text: bodyText,
      html: bodyHtml,
      attachments,
    });

    return NextResponse.json({ success: true, messageId: info.messageId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("Invalid login")) {
      return NextResponse.json({ error: "Gmail auth failed. Check your App Password." }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
