import { NextRequest, NextResponse } from "next/server";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { Application } from "@/types/crm";

export interface InboxReply {
  applicationId: string;
  company: string;
  role: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  bodyText: string;
  receivedAt: string;
  uid: number;
}

export async function POST(req: NextRequest) {
  let client: ImapFlow | null = null;

  try {
    const {
      gmailUser,
      appPassword,
      applications,
    }: {
      gmailUser: string;
      appPassword: string;
      applications: Application[];
    } = await req.json();

    if (!gmailUser || !appPassword) {
      return NextResponse.json({ error: "Gmail credentials required." }, { status: 400 });
    }

    // Only check apps that were sent and haven't been replied/rejected yet
    const checkable = applications.filter(
      (a) =>
        (a.status === "sent" || a.status === "no_response") &&
        a.email &&
        a.dateApplied
    );

    if (!checkable.length) {
      return NextResponse.json({ replies: [], message: "No sent applications to check." });
    }

    // Connect to Gmail IMAP
    client = new ImapFlow({
      host: "imap.gmail.com",
      port: 993,
      secure: true,
      auth: { user: gmailUser, pass: appPassword },
      logger: false,
    });

    await client.connect();

    const replies: InboxReply[] = [];

    const lock = await client.getMailboxLock("INBOX");
    try {
      for (const app of checkable) {
        const since = new Date(app.dateApplied!);
        // Allow a 1-day buffer before the send date
        since.setDate(since.getDate() - 1);

        // Search for emails from this contact's email address
        const uids = await client.search({
          from: app.email,
          since,
        });

        const uidList = Array.isArray(uids) ? uids : [];
        if (!uidList.length) continue;

        // Fetch the most recent matching email
        const latestUid = uidList[uidList.length - 1];
        const msg = await client.fetchOne(
          latestUid.toString(),
          { source: true },
          { uid: true }
        );

        if (!msg || !msg.source) continue;

        // Parse the raw email with mailparser
        const parsed = await simpleParser(msg.source as Buffer);

        const fromAddr =
          parsed.from?.value?.[0]?.address ?? app.email;
        const fromName =
          parsed.from?.value?.[0]?.name ?? app.contactName ?? "";
        const subject   = parsed.subject ?? "(no subject)";
        const bodyText  = (parsed.text ?? parsed.html ?? "")
          .toString()
          .replace(/<[^>]+>/g, " ")   // strip HTML tags
          .replace(/\s{3,}/g, "\n")
          .trim()
          .slice(0, 2000);
        const receivedAt = (parsed.date ?? new Date()).toISOString();

        // Skip if this looks like it's from before we sent the email
        if (new Date(receivedAt) < new Date(app.dateApplied!)) continue;

        replies.push({
          applicationId: app.id,
          company:       app.company,
          role:          app.role,
          fromEmail:     fromAddr,
          fromName,
          subject,
          bodyText,
          receivedAt,
          uid:           latestUid,
        });
      }
    } finally {
      lock.release();
    }

    await client.logout();

    return NextResponse.json({ replies });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    if (message.includes("AUTHENTICATIONFAILED") || message.includes("Invalid credentials")) {
      return NextResponse.json(
        { error: "Gmail authentication failed. Check your email and App Password." },
        { status: 401 }
      );
    }

    return NextResponse.json({ error: `Inbox check failed: ${message}` }, { status: 500 });
  } finally {
    if (client) {
      try { await client.logout(); } catch { /* ignore */ }
    }
  }
}
