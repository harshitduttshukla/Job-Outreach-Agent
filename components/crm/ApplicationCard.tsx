"use client";
import { useState } from "react";
import {
  User, Mail, Calendar, RefreshCw, Trash2,
  ChevronDown, ChevronUp, MessageSquare, Zap,
  Send, CheckCircle, Loader2, XCircle, Star,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "./StatusBadge";
import { Modal } from "@/components/ui/modal";
import type { Application, ApplicationStatus, NextAction } from "@/types/crm";

const actionColors: Record<NextAction, string> = {
  "Send follow-up":        "text-orange-400",
  "Wait":                  "text-zinc-400",
  "Move on":               "text-red-400",
  "Prepare for interview": "text-emerald-400",
  "Schedule follow-up":    "text-amber-400",
  "Archive":               "text-zinc-500",
};

function fmt(ts: string | null) {
  if (!ts) return "—";
  try { return format(parseISO(ts), "MMM d, yyyy"); }
  catch { return "—"; }
}

export function ApplicationCard({
  app,
  nextAction,
  actionReason,
  followUpEmail,
  gmailReady,
  onDelete,
  onMarkSent,
  onSendEmail,
  onLogReply,
  onGenerateFollowUp,
  onStatusChange,
}: {
  app: Application;
  nextAction?: NextAction;
  actionReason?: string;
  followUpEmail?: string;
  gmailReady: boolean;
  onDelete: (id: string) => void;
  onMarkSent: (app: Application) => void;
  onSendEmail: (app: Application) => void;
  onLogReply: (app: Application, reply: string) => void;
  onGenerateFollowUp: (app: Application) => void;
  onStatusChange: (app: Application, status: ApplicationStatus) => void;
}) {
  const [expanded,    setExpanded]    = useState(false);
  const [replyModal,  setReplyModal]  = useState(false);
  const [replyText,   setReplyText]   = useState("");
  const [sending,     setSending]     = useState(false);

  const handleSend = async () => {
    setSending(true);
    try { await onSendEmail(app); }
    finally { setSending(false); }
  };

  const isDraft     = app.status === "draft";
  const canFollowUp = (app.status === "sent" || app.status === "no_response") && app.followUpCount < 2;
  const canLogReply = app.status !== "rejected";
  const canInterview = app.status !== "interview" && app.status !== "rejected" && app.status !== "draft";
  const canReject    = app.status !== "rejected";

  return (
    <>
      <Card className="hover:border-zinc-700 transition-all duration-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-white text-sm truncate">{app.company}</h3>
              <StatusBadge status={app.status} />
              {app.followUpCount > 0 && (
                <span className="text-xs text-zinc-500">FU#{app.followUpCount}</span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">{app.role}</p>
          </div>

          <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
            {/* Send via Gmail */}
            {isDraft && (
              <button
                onClick={handleSend}
                disabled={sending || !app.email}
                title={!app.email ? "Add recipient email first" : gmailReady ? `Send to ${app.email}` : "Add Gmail credentials in Settings"}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
                  gmailReady && app.email
                    ? "bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 border-blue-500/40"
                    : "text-zinc-500 border-zinc-700 opacity-50 cursor-not-allowed"
                }`}
              >
                {sending ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                {sending ? "Sending..." : "Send"}
              </button>
            )}

            {/* Mark sent locally */}
            {isDraft && !gmailReady && (
              <button onClick={() => onMarkSent(app)} title="Mark as sent" className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/50 rounded-lg transition-colors">
                <CheckCircle size={14} />
              </button>
            )}

            {/* Mark Interview */}
            {canInterview && (
              <button
                onClick={() => onStatusChange(app, "interview")}
                title="Mark as Interview stage"
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-colors"
              >
                <Star size={10} /> Interview
              </button>
            )}

            {/* Mark Rejected */}
            {canReject && (
              <button
                onClick={() => onStatusChange(app, "rejected")}
                title="Mark as Rejected"
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-colors"
              >
                <XCircle size={10} /> Reject
              </button>
            )}

            {/* Follow-up */}
            {canFollowUp && (
              <button onClick={() => onGenerateFollowUp(app)} title="Generate follow-up" className="p-1.5 text-orange-400 hover:text-orange-300 hover:bg-orange-500/10 rounded-lg transition-colors">
                <RefreshCw size={14} />
              </button>
            )}

            {/* Log reply */}
            {canLogReply && (
              <button onClick={() => setReplyModal(true)} title="Log a reply" className="p-1.5 text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors">
                <MessageSquare size={14} />
              </button>
            )}

            {/* Expand */}
            <button onClick={() => setExpanded(v => !v)} className="p-1.5 text-zinc-400 hover:text-white rounded-lg transition-colors">
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {/* Delete */}
            <button onClick={() => onDelete(app.id)} className="p-1.5 text-zinc-600 hover:text-red-400 rounded-lg transition-colors">
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Meta */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-zinc-500">
          {app.contactName && <span className="flex items-center gap-1"><User size={11} />{app.contactName}</span>}
          {app.email       && <span className="flex items-center gap-1"><Mail size={11} />{app.email}</span>}
          {app.dateApplied && <span className="flex items-center gap-1"><Calendar size={11} />Sent {fmt(app.dateApplied)}</span>}
          {app.followUpDue && app.status === "sent" && (
            <span className="flex items-center gap-1 text-orange-400/70"><RefreshCw size={11} />FU due {fmt(app.followUpDue)}</span>
          )}
        </div>

        {/* Next action */}
        {nextAction && (
          <div className="mt-3 flex items-center gap-2">
            <Zap size={11} className={actionColors[nextAction]} />
            <span className={`text-xs font-medium ${actionColors[nextAction]}`}>{nextAction}</span>
            {actionReason && <span className="text-xs text-zinc-500">- {actionReason}</span>}
          </div>
        )}

        {/* Expanded */}
        {expanded && (
          <div className="mt-4 space-y-3 border-t border-zinc-800 pt-4">
            {app.emailContent && (
              <div>
                <p className="text-xs font-medium text-zinc-400 mb-1">Email Content</p>
                <pre className="text-xs text-zinc-300 bg-zinc-800/60 rounded-lg p-3 whitespace-pre-wrap font-mono leading-relaxed max-h-52 overflow-y-auto">
                  {app.emailContent}
                </pre>
              </div>
            )}

            {app.replyContent && (
              <div>
                <p className="text-xs font-medium text-zinc-400 mb-1">
                  Reply Received
                  {app.replyClassification && (
                    <span className={`ml-2 capitalize ${
                      app.replyClassification === "positive" ? "text-emerald-400"
                      : app.replyClassification === "rejection" ? "text-red-400"
                      : "text-amber-400"
                    }`}>({app.replyClassification})</span>
                  )}
                </p>
                <pre className="text-xs text-zinc-300 bg-zinc-800/60 rounded-lg p-3 whitespace-pre-wrap font-mono leading-relaxed max-h-36 overflow-y-auto">
                  {app.replyContent}
                </pre>
              </div>
            )}

            {followUpEmail && (
              <div>
                <p className="text-xs font-medium text-orange-400 mb-1">Generated Follow-up</p>
                <pre className="text-xs text-zinc-300 bg-orange-500/5 border border-orange-500/20 rounded-lg p-3 whitespace-pre-wrap font-mono leading-relaxed max-h-48 overflow-y-auto">
                  {followUpEmail}
                </pre>
              </div>
            )}

            {app.notes && (
              <div>
                <p className="text-xs font-medium text-zinc-400 mb-1">Notes</p>
                <p className="text-xs text-zinc-300">{app.notes}</p>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Reply Modal */}
      <Modal open={replyModal} onClose={() => setReplyModal(false)} title={`Log Reply — ${app.company}`}>
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">Paste the reply you received. Claude will classify it and update the application status.</p>
          <textarea
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Paste reply email content here..."
            rows={8}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl p-3 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
          />
          <div className="flex gap-3 justify-end">
            <button onClick={() => setReplyModal(false)} className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors">Cancel</button>
            <button
              disabled={!replyText.trim()}
              onClick={() => { onLogReply(app, replyText.trim()); setReplyModal(false); setReplyText(""); }}
              className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
            >
              Analyze and Log Reply
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
