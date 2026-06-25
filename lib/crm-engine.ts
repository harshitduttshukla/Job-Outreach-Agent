/**
 * CRM Engine — core business logic for the Job Outreach Agent
 *
 * Handles:
 *  • Application lifecycle management
 *  • Follow-up decision engine
 *  • Status insights computation
 *  • Next-action recommendation
 */

import { v4 as uuidv4 } from "uuid";
import { differenceInDays, addDays, formatISO, parseISO } from "date-fns";
import type {
  Application,
  ApplicationStatus,
  CreateApplicationPayload,
  CRMDashboardOutput,
  FollowUpDecision,
  NextAction,
  ReplyClassification,
  StatusInsights,
} from "@/types/crm";

// ─── Constants ─────────────────────────────────────────────────────────────
const FOLLOW_UP_WINDOW_MIN = 5;   // days
const FOLLOW_UP_WINDOW_MAX = 7;
const MAX_FOLLOW_UPS = 2;

// ─── Helpers ───────────────────────────────────────────────────────────────

export function now(): string {
  return formatISO(new Date());
}

function randomFollowUpDays(): number {
  return (
    FOLLOW_UP_WINDOW_MIN +
    Math.floor(Math.random() * (FOLLOW_UP_WINDOW_MAX - FOLLOW_UP_WINDOW_MIN + 1))
  );
}

// ─── Application CRUD ──────────────────────────────────────────────────────

export function createApplication(
  payload: CreateApplicationPayload
): Application {
  const ts = now();
  return {
    id: uuidv4(),
    company: payload.company,
    role: payload.role,
    contactName: payload.contactName,
    email: payload.email,
    emailContent: payload.emailContent,
    notes: payload.notes ?? "",
    status: "draft",
    appType: payload.appType ?? "job",
    dateApplied: null,
    lastContacted: null,
    followUpDue: null,
    followUpCount: 0,
    createdAt: ts,
    updatedAt: ts,
  };
}

export function markAsSent(app: Application): Application {
  const ts = now();
  const followUpDate = formatISO(
    addDays(new Date(), randomFollowUpDays())
  );
  return {
    ...app,
    status: "sent",
    dateApplied: app.dateApplied ?? ts,
    lastContacted: ts,
    followUpDue: followUpDate,
    updatedAt: ts,
  };
}

export function applyReplyClassification(
  app: Application,
  classification: ReplyClassification,
  replyContent: string
): Application {
  const statusMap: Record<ReplyClassification, ApplicationStatus> = {
    positive: "replied",
    neutral: "replied",
    rejection: "rejected",
  };

  // Promote to "interview" if the reply explicitly mentions interview/call
  const isInterview =
    classification === "positive" &&
    /interview|call|schedule|chat|meet|zoom|teams|google meet/i.test(
      replyContent
    );

  return {
    ...app,
    status: isInterview ? "interview" : statusMap[classification],
    replyContent,
    replyClassification: classification,
    lastContacted: now(),
    updatedAt: now(),
  };
}

export function incrementFollowUp(app: Application): Application {
  const ts = now();
  const nextDue = formatISO(addDays(new Date(), randomFollowUpDays()));
  return {
    ...app,
    followUpCount: app.followUpCount + 1,
    lastContacted: ts,
    followUpDue: nextDue,
    status: "sent",           // reset to sent after follow-up
    updatedAt: ts,
  };
}

// ─── Follow-up Decision Engine ─────────────────────────────────────────────

export function runFollowUpEngine(
  applications: Application[]
): FollowUpDecision[] {
  const today = new Date();

  return applications.map((app): FollowUpDecision => {
    const daysSince = app.lastContacted
      ? differenceInDays(today, parseISO(app.lastContacted))
      : 0;

    const followUpDuePassed =
      app.followUpDue && today > parseISO(app.followUpDue);

    // Rejected — never follow up
    if (app.status === "rejected") {
      return {
        applicationId: app.id,
        company: app.company,
        role: app.role,
        daysSinceContact: daysSince,
        followUpCount: app.followUpCount,
        recommendation: "rejected",
        reason: "Application was rejected. No follow-up warranted.",
      };
    }

    // Already replied / in interview — no follow-up needed
    if (app.status === "interview" || app.status === "replied") {
      return {
        applicationId: app.id,
        company: app.company,
        role: app.role,
        daysSinceContact: daysSince,
        followUpCount: app.followUpCount,
        recommendation: "skip",
        reason: "Active conversation in progress.",
      };
    }

    // Max follow-ups reached
    if (app.followUpCount >= MAX_FOLLOW_UPS) {
      return {
        applicationId: app.id,
        company: app.company,
        role: app.role,
        daysSinceContact: daysSince,
        followUpCount: app.followUpCount,
        recommendation: "max_reached",
        reason: `Maximum ${MAX_FOLLOW_UPS} follow-ups already sent. Move on.`,
      };
    }

    // Needs follow-up
    if (
      (app.status === "sent" || app.status === "no_response") &&
      followUpDuePassed
    ) {
      return {
        applicationId: app.id,
        company: app.company,
        role: app.role,
        daysSinceContact: daysSince,
        followUpCount: app.followUpCount,
        recommendation: "send",
        reason: `No reply after ${daysSince} days. Follow-up #${
          app.followUpCount + 1
        } recommended.`,
      };
    }

    // Still waiting
    const daysUntilDue = app.followUpDue
      ? differenceInDays(parseISO(app.followUpDue), today)
      : 0;
    return {
      applicationId: app.id,
      company: app.company,
      role: app.role,
      daysSinceContact: daysSince,
      followUpCount: app.followUpCount,
      recommendation: "skip",
      reason: `Follow-up window not reached. ${
        daysUntilDue > 0 ? `${daysUntilDue} days remaining.` : "Check soon."
      }`,
    };
  });
}

// ─── Status Insights ───────────────────────────────────────────────────────

export function computeInsights(
  applications: Application[]
): StatusInsights {
  const total = applications.length;
  const counts = {
    draft: 0,
    sent: 0,
    replied: 0,
    interview: 0,
    rejected: 0,
    no_response: 0,
  };

  for (const app of applications) {
    counts[app.status] = (counts[app.status] ?? 0) + 1;
  }

  const responded = counts.replied + counts.interview + counts.rejected;
  const sent = counts.sent + counts.no_response + responded;
  const responseRate = sent > 0 ? Math.round((responded / sent) * 100) : 0;

  const pendingFollowUps = applications.filter(
    (a) =>
      (a.status === "sent" || a.status === "no_response") &&
      a.followUpCount < MAX_FOLLOW_UPS &&
      a.followUpDue &&
      new Date() > parseISO(a.followUpDue)
  ).length;

  const highPriorityLeads = applications.filter(
    (a) =>
      a.status === "replied" ||
      a.status === "interview" ||
      (a.status === "sent" &&
        a.followUpCount === 0 &&
        a.followUpDue &&
        new Date() > parseISO(a.followUpDue))
  );

  return {
    total,
    ...counts,
    responseRate,
    pendingFollowUps,
    highPriorityLeads,
  };
}

// ─── Next Action Recommender ────────────────────────────────────────────────

export function recommendNextAction(app: Application): {
  action: NextAction;
  reason: string;
} {
  const today = new Date();
  const daysSince = app.lastContacted
    ? differenceInDays(today, parseISO(app.lastContacted))
    : null;

  switch (app.status) {
    case "draft":
      return { action: "Send follow-up", reason: "Email drafted but not sent yet." };

    case "sent":
    case "no_response": {
      if (app.followUpCount >= MAX_FOLLOW_UPS) {
        return { action: "Move on", reason: "Max follow-ups reached. No response received." };
      }
      if (app.followUpDue && today > parseISO(app.followUpDue)) {
        return {
          action: "Send follow-up",
          reason: `${daysSince} days with no reply. Time to follow up.`,
        };
      }
      return { action: "Wait", reason: "Follow-up window not yet reached." };
    }

    case "replied":
      return {
        action: "Schedule follow-up",
        reason: "Reply received. Keep the conversation going.",
      };

    case "interview":
      return {
        action: "Prepare for interview",
        reason: "Interview stage reached — prepare thoroughly.",
      };

    case "rejected":
      return {
        action: "Move on",
        reason: "Application rejected. Focus energy elsewhere.",
      };

    default:
      return { action: "Wait", reason: "Monitoring status." };
  }
}

// ─── Full Dashboard Output ─────────────────────────────────────────────────

export function buildDashboardOutput(
  applications: Application[]
): CRMDashboardOutput {
  const insights = computeInsights(applications);
  const followUpDecisions = runFollowUpEngine(applications);
  const suggestedActions = applications.map((app) => {
    const { action, reason } = recommendNextAction(app);
    return {
      applicationId: app.id,
      company: app.company,
      role: app.role,
      action,
      reason,
    };
  });

  return { insights, followUpDecisions, suggestedActions };
}
