import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { markAsSent } from "@/lib/crm-engine";
import type { Application } from "@/types/crm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      application,
      senderEmail,
      appPassword,
      resumeBase64,
      resumeFilename,
    }: {
      application: Application;
      senderEmail: string;
      appPassword: string;
      resumeBase64?: string;
      resumeFilename?: string;
    } = body;

    // ── Validation ────────────────────────────────────────────────────────
    if (!senderEmail || !appPassword) {
      return NextResponse.json(
        { error: "Gmail address and App Password are required." },
        { status: 400 }
      );
    }
    if (!application?.email) {
      return NextResponse.json(
        { error: "Recipient email address is missing on this application." },
        { status: 400 }
      );
    }
    if (!application?.emailContent) {
      return NextResponse.json(
        { error: "Email content is empty. Generate or write an email first." },
        { status: 400 }
      );
    }

    // ── Parse subject + body from emailContent ────────────────────────────
    const lines = application.emailContent.split("\n");
    let subject = `${application.role} Opportunity — ${application.company}`;
    let bodyLines = lines;

    const subjectLine = lines.find((l) =>
      l.toLowerCase().startsWith("subject:")
    );
    if (subjectLine) {
      subject = subjectLine.replace(/^subject:\s*/i, "").trim();
      bodyLines = lines.filter((l) => l !== subjectLine);
    }

    const bodyText = bodyLines.join("\n").trim();

    // ── Convert plain text to basic HTML ─────────────────────────────────
    const bodyHtml = `
      <div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.7; color: #222; max-width: 620px;">
        ${bodyText
          .split("\n")
          .map((line) =>
            line.trim() === "" ? "<br/>" : `<p style="margin:0 0 4px 0">${line}</p>`
          )
          .join("")}
      </div>
    `;

    // ── Build attachments ─────────────────────────────────────────────────
    const attachments: nodemailer.SendMailOptions["attachments"] = [];
    if (resumeBase64 && resumeFilename) {
      attachments.push({
        filename: resumeFilename,
        content: Buffer.from(resumeBase64, "base64"),
      });
    }

    // ── Create transporter (Gmail SMTP) ───────────────────────────────────
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: senderEmail,
        pass: appPassword,
      },
    });

    // ── Send ──────────────────────────────────────────────────────────────
    const info = await transporter.sendMail({
      from: `"${senderEmail.split("@")[0]}" <${senderEmail}>`,
      to: application.email,
      subject,
      text: bodyText,
      html: bodyHtml,
      attachments,
    });

    // ── Update application status ─────────────────────────────────────────
    const updatedApp = markAsSent(application);

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
      application: updatedApp,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    // User-friendly Gmail errors
    if (message.includes("Invalid login") || message.includes("Username and Password")) {
      return NextResponse.json(
        {
          error:
            "Gmail authentication failed. Check your email and App Password. Make sure 2-Step Verification is ON at myaccount.google.com → Security → App Passwords.",
        },
        { status: 401 }
      );
    }
    if (message.includes("ECONNREFUSED") || message.includes("ETIMEDOUT")) {
      return NextResponse.json(
        { error: "Could not connect to Gmail SMTP. Check your network." },
        { status: 503 }
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
