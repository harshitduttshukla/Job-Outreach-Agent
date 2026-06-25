"use client";

import { useState } from "react";
import {
  BarChart2, Send, MessageCircle, Calendar, XCircle,
  Clock, TrendingUp, Zap, ArrowRight, Inbox, Loader2,
  CheckCircle, AlertCircle, RefreshCw,
} from "lucide-react";
import type { CRMDashboardOutput } from "@/types/crm";
import type { InboxReply } from "@/app/api/check-inbox/route";

function StatCard({
  label, value, sub, color, icon: Icon,
}: {
  label: string; value: string | number; sub?: string;
  color: string; icon: React.ElementType;
}) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex items-start gap-4">
      <div className={`p-2.5 rounded-xl ${color}`}>
        <Icon size={18} />
      </div>
      <div>
        <p className="text-2xl font-bold text-white leading-none">{value}</p>
        <p className="text-xs text-zinc-400 mt-1">{label}</p>
        {sub && <p className="text-[11px] text-zinc-600 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export function OverviewTab({
  dashboard,
  gmailUser,
  appPassword,
  onNavigate,
  onAnalyzeReply,
  onCheckInbox,
}: {
  dashboard: CRMDashboardOutput | null;
  gmailUser: string;
  appPassword: string;
  onNavigate: (tab: "applications" | "followups") => void;
  onAnalyzeReply: (applicationId: string, replyContent: string) => void;
  onCheckInbox: () => Promise<InboxReply[]>;
}) {
  const [checking,  setChecking]  = useState(false);
  const [replies,   setReplies]   = useState<InboxReply[]>([]);
  const [lastCheck, setLastCheck] = useState<string | null>(null);
  const [checkErr,  setCheckErr]  = useState("");

  const handleCheckInbox = async () => {
    if (!gmailUser || !appPassword) return;
    setChecking(true);
    setCheckErr("");
    try {
      const found = await onCheckInbox();
      setReplies(found);
      setLastCheck(new Date().toLocaleTimeString());
      if (found.length === 0) setCheckErr("No new replies found.");
    } catch (e) {
      setCheckErr(e instanceof Error ? e.message : "Check failed");
    } finally {
      setChecking(false);
    }
  };

  if (!dashboard) {
    return (
      <div className="flex items-center justify-center h-64 text-zinc-500">
        <p>No applications yet. Use AI Job Search to find leads.</p>
      </div>
    );
  }

  const { insights, followUpDecisions, suggestedActions } = dashboard;
  const actionable = followUpDecisions.filter((d) => d.recommendation === "send");

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={BarChart2}     label="Total Applications" value={insights.total}          color="bg-zinc-700/60 text-zinc-300"       />
        <StatCard icon={Send}          label="Emails Sent"         value={insights.sent}           color="bg-blue-500/20 text-blue-400"        />
        <StatCard icon={MessageCircle} label="Replies Received"    value={insights.replied}        color="bg-amber-500/20 text-amber-400"      />
        <StatCard icon={Calendar}      label="Interviews"          value={insights.interview}      color="bg-emerald-500/20 text-emerald-400"  />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Response Rate"  value={`${insights.responseRate}%`} color="bg-violet-500/20 text-violet-400"  sub="of sent emails"  />
        <StatCard icon={Clock}      label="No Response"    value={insights.no_response}         color="bg-zinc-600/40 text-zinc-400"      />
        <StatCard icon={XCircle}    label="Rejected"       value={insights.rejected}            color="bg-red-500/20 text-red-400"        />
        <StatCard icon={Zap}        label="Follow-ups Due" value={insights.pendingFollowUps}    color="bg-orange-500/20 text-orange-400"  sub="need attention"  />
      </div>

      {/* Inbox Checker */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Inbox size={16} className="text-blue-400" />
            <h3 className="text-sm font-semibold text-white">Inbox Monitor</h3>
            {lastCheck && (
              <span className="text-xs text-zinc-500">Last checked: {lastCheck}</span>
            )}
          </div>
          {gmailUser && appPassword ? (
            <button
              onClick={handleCheckInbox}
              disabled={checking}
              className="flex items-center gap-2 px-4 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-xs font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              {checking ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
              {checking ? "Checking Gmail..." : "Check for Replies"}
            </button>
          ) : (
            <span className="text-xs text-zinc-500">Add Gmail credentials in Settings to enable</span>
          )}
        </div>

        {/* Reply cards */}
        {replies.length > 0 && (
          <div className="space-y-3">
            {replies.map((reply) => (
              <div key={`${reply.applicationId}-${reply.uid}`} className="bg-zinc-800/60 border border-zinc-700 rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-white">{reply.company}</span>
                      <span className="text-xs text-zinc-400">{reply.role}</span>
                      <span className="text-xs text-emerald-400 flex items-center gap-1">
                        <CheckCircle size={10} /> New Reply
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      From: {reply.fromName || reply.fromEmail} &middot; {new Date(reply.receivedAt).toLocaleDateString()}
                    </p>
                    <p className="text-xs font-medium text-zinc-300 mt-1">{reply.subject}</p>
                    <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{reply.bodyText}</p>
                  </div>
                  <button
                    onClick={() => onAnalyzeReply(reply.applicationId, reply.bodyText)}
                    className="shrink-0 px-3 py-1.5 bg-violet-600/80 hover:bg-violet-500 text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    Analyze Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {checkErr && !replies.length && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 mt-2">
            <AlertCircle size={12} />
            {checkErr}
          </div>
        )}

        {!checking && !lastCheck && (
          <p className="text-xs text-zinc-500">
            Automatically scans your Gmail inbox for replies from all contacts you emailed. Click "Check for Replies" or it auto-checks every 5 minutes.
          </p>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* High priority leads */}
        {insights.highPriorityLeads.length > 0 && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">High Priority Leads</h3>
              <button onClick={() => onNavigate("applications")} className="text-xs text-violet-400 hover:underline flex items-center gap-1">
                View all <ArrowRight size={11} />
              </button>
            </div>
            <div className="space-y-2">
              {insights.highPriorityLeads.slice(0, 5).map((app) => (
                <div key={app.id} className="flex items-center justify-between bg-zinc-800/50 rounded-xl px-3 py-2.5">
                  <div>
                    <span className="text-sm font-medium text-white">{app.company}</span>
                    <span className="text-xs text-zinc-500 ml-2">{app.role}</span>
                  </div>
                  <span className={`text-xs capitalize px-2 py-0.5 rounded-full ${
                    app.status === "interview" ? "bg-emerald-500/20 text-emerald-400"
                    : app.status === "replied"  ? "bg-amber-500/20 text-amber-400"
                    : "bg-blue-500/20 text-blue-400"
                  }`}>{app.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Suggested actions */}
        {suggestedActions.length > 0 && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Suggested Actions</h3>
              {actionable.length > 0 && (
                <button onClick={() => onNavigate("followups")} className="text-xs text-orange-400 hover:underline flex items-center gap-1">
                  {actionable.length} due <ArrowRight size={11} />
                </button>
              )}
            </div>
            <div className="space-y-2">
              {suggestedActions.slice(0, 6).map((sa) => (
                <div key={sa.applicationId} className="flex items-center justify-between bg-zinc-800/50 rounded-xl px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-white truncate block">{sa.company}</span>
                    <span className="text-xs text-zinc-500">{sa.role}</span>
                  </div>
                  <span className={`text-xs font-medium ml-3 shrink-0 ${
                    sa.action === "Send follow-up"          ? "text-orange-400"
                    : sa.action === "Prepare for interview" ? "text-emerald-400"
                    : sa.action === "Move on"               ? "text-red-400"
                    : "text-zinc-400"
                  }`}>{sa.action}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {insights.total === 0 && (
        <div className="text-center py-20 text-zinc-500">
          <BarChart2 size={40} className="mx-auto mb-3 opacity-20" />
          <p className="text-base font-medium text-zinc-400">No applications tracked yet</p>
          <p className="text-sm mt-1">Use AI Job Search to find leads and add them</p>
        </div>
      )}
    </div>
  );
}
