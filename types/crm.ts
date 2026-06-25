// ─── Core CRM Types ────────────────────────────────────────────────────────

export type ApplicationStatus =
  | "draft"
  | "sent"
  | "replied"
  | "interview"
  | "rejected"
  | "no_response";

export type AppType = "job" | "internship";   // NEW — tag every application

export type ReplyClassification = "positive" | "neutral" | "rejection";

export type NextAction =
  | "Send follow-up"
  | "Wait"
  | "Move on"
  | "Prepare for interview"
  | "Schedule follow-up"
  | "Archive";

export interface Application {
  id: string;
  company: string;
  role: string;
  contactName: string;
  email: string;
  status: ApplicationStatus;
  appType: AppType;                  // "job" | "internship"
  dateApplied: string | null;
  lastContacted: string | null;
  followUpDue: string | null;
  followUpCount: number;
  emailContent: string;
  notes: string;
  replyContent?: string;
  replyClassification?: ReplyClassification;
  createdAt: string;
  updatedAt: string;
}

// ─── Project / Professor Outreach ──────────────────────────────────────────

export type ProjectStatus =
  | "idea_pending"      // waiting for user to choose an idea
  | "abstract_pending"  // idea chosen, abstract not yet generated
  | "abstract_ready"    // abstract generated, ready to send
  | "professors_found"  // professors found, emails drafted
  | "sent"              // emails sent to professors
  | "replied";          // at least one professor replied

export interface ProjectIdea {
  title: string;
  summary: string;          // 2-3 sentence description
  inspiration: string;      // real project/paper it is inspired by
  novelty: string;          // what makes it new
}

export interface Professor {
  name: string;
  college: string;
  department: string;
  email: string;
  researchAreas: string;
  profileUrl: string;
  emailSource: string;
  emailContent?: string;    // personalised draft
  sent?: boolean;
}

export interface ProjectRecord {
  id: string;
  domains: string[];
  userAbstractInput: string;    // optional user-supplied abstract/description
  ideas: ProjectIdea[];
  selectedIdeaIndex: number | null;
  abstract: string;             // generated full abstract
  abstractPdfBase64: string;    // PDF as base64
  colleges: string[];
  professors: Professor[];
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

// ─── API Payloads ──────────────────────────────────────────────────────────

export interface CreateApplicationPayload {
  company: string;
  role: string;
  contactName: string;
  email: string;
  emailContent: string;
  notes?: string;
  appType?: AppType;
}

export interface UpdateStatusPayload {
  id: string;
  status: ApplicationStatus;
}

export interface LogReplyPayload {
  id: string;
  replyContent: string;
}

export interface GenerateEmailPayload {
  resumeText: string;
  company: string;
  role: string;
  contactName: string;
  jobDescription?: string;
  anthropicKey: string;
}

export interface GenerateFollowUpPayload {
  applicationId: string;
  anthropicKey: string;
}

export interface SendEmailPayload {
  applicationId: string;
  senderEmail: string;
  appPassword: string;
  resumeBase64?: string;
  resumeFilename?: string;
}

export interface AnalyzeReplyPayload {
  applicationId: string;
  replyContent: string;
  anthropicKey: string;
}

// ─── Response Shapes ───────────────────────────────────────────────────────

export interface StatusInsights {
  total: number;
  draft: number;
  sent: number;
  replied: number;
  interview: number;
  rejected: number;
  no_response: number;
  responseRate: number;
  pendingFollowUps: number;
  highPriorityLeads: Application[];
}

export interface FollowUpDecision {
  applicationId: string;
  company: string;
  role: string;
  daysSinceContact: number;
  followUpCount: number;
  recommendation: "send" | "skip" | "max_reached" | "rejected";
  reason: string;
}

export interface CRMDashboardOutput {
  insights: StatusInsights;
  followUpDecisions: FollowUpDecision[];
  suggestedActions: Array<{
    applicationId: string;
    company: string;
    role: string;
    action: NextAction;
    reason: string;
  }>;
}
