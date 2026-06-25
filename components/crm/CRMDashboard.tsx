"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Loader2,
  Filter,
  Search,
  RefreshCw,
  LayoutDashboard,
  List,
} from "lucide-react";
import {
  loadApplications,
  upsertApplication,
  deleteApplication,
} from "@/lib/storage";
import {
  createApplication,
  markAsSent,
  buildDashboardOutput,
} from "@/lib/crm-engine";
import { InsightsPanel } from "./InsightsPanel";
import { ApplicationCard } from "./ApplicationCard";
import { FollowUpPanel } from "./FollowUpPanel";
import { NewApplicationForm } from "./NewApplicationForm";
import type {
  Application,
  ApplicationStatus,
  CRMDashboardOutput,
  NextAction,
} from "@/types/crm";

const STATUS_FILTERS: { label: string; value: ApplicationStatus | "all" }[] = [
  { label: "All",         value: "all"         },
  { label: "Draft",       value: "draft"       },
  { label: "Sent",        value: "sent"        },
  { label: "Replied",     value: "replied"     },
  { label: "Interview",   value: "interview"   },
  { label: "No Response", value: "no_response" },
  { label: "Rejected",    value: "rejected"    },
];

export function CRMDashboard({
  resumeText,
  resumeBase64,
  resumeFilename,
  apiKey,
  gmailUser,
  appPassword,
}: {
  resumeText: string;
  resumeBase64: string;
  resumeFilename: string;
  apiKey: string;
  gmailUser: string;
  appPassword: string;
}) {
  const [apps, setApps]           = useState<Application[]>([]);
  const [dashboard, setDashboard] = useState<CRMDashboardOutput | null>(null);
  const [followUpEmails, setFollowUpEmails] = useState<Record<string, string>>({});
  const [filter, setFilter]       = useState<ApplicationStatus | "all">("all");
  const [search, setSearch]       = useState("");
  const [newFormOpen, setNewFormOpen] = useState(false);
  const [loading, setLoading]     = useState(false);
  const [view, setView]           = useState<"dashboard" | "list">("dashboard");
  const [toastMsg, setToastMsg]   = useState("");

  const toast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 4000);
  };

  // Load from localStorage
  useEffect(() => {
    const loaded = loadApplications();
    setApps(loaded);
    setDashboard(buildDashboardOutput(loaded));
  }, []);

  const refresh = useCallback((updated: Application[]) => {
    setApps(updated);
    setDashboard(buildDashboardOutput(updated));
  }, []);

  // ── Filtered + searched list ────────────────────────────────────────────
  const visible = apps.filter((a) => {
    const matchesFilter = filter === "all" || a.status === filter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      a.company.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      a.contactName.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  // ── Handlers ────────────────────────────────────────────────────────────

  const handleDelete = (id: string) => {
    const updated = deleteApplication(id);
    refresh(updated);
    toast("Application deleted.");
  };

  /** Mark as sent locally (no actual email) */
  const handleMarkSent = (app: Application) => {
    const updated = upsertApplication(markAsSent(app));
    refresh(updated);
    toast(`Marked "${app.company}" as sent.`);
  };

  /** Send email via Gmail SMTP + mark as sent */
  const handleSendEmail = async (app: Application) => {
    if (!gmailUser || !appPassword) {
      toast("⚠️ Enter your Gmail address and App Password in the Setup panel to send emails.");
      return;
    }
    if (!app.email) {
      toast("⚠️ This application has no recipient email address. Edit it first.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          application: app,
          senderEmail: gmailUser,
          appPassword,
          resumeBase64:   resumeBase64  || undefined,
          resumeFilename: resumeFilename || undefined,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      const updated = upsertApplication(data.application);
      refresh(updated);
      toast(`✅ Email sent to ${app.email} (${app.company})!`);
    } catch (e) {
      toast(`❌ ${e instanceof Error ? e.message : "Send failed"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogReply = async (app: Application, replyContent: string) => {
    if (!apiKey) {
      toast("⚠️ Enter your API key to analyze replies.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/applications/${app.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: app.id,
          replyContent,
          anthropicKey: apiKey,
          application: app,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      const updated = upsertApplication(data.application);
      refresh(updated);
      toast(`Reply classified as "${data.analysis.classification}". Status updated.`);
    } catch (e) {
      toast(`Error: ${e instanceof Error ? e.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateFollowUp = async (app: Application) => {
    if (!apiKey) {
      toast("⚠️ Enter your API key to generate follow-ups.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/applications/${app.id}/followup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anthropicKey: apiKey, application: app }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setFollowUpEmails((prev) => ({ ...prev, [app.id]: data.followUpEmail }));
      const updated = upsertApplication(data.application);
      refresh(updated);
      toast(`Follow-up email generated for ${app.company}.`);
    } catch (e) {
      toast(`Error: ${e instanceof Error ? e.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateFollowUpById = (id: string) => {
    const app = apps.find((a) => a.id === id);
    if (app) handleGenerateFollowUp(app);
  };

  const handleAIGenerate = async (form: {
    company: string; role: string; contactName: string;
    email: string; jobDescription: string; notes: string;
  }) => {
    const res = await fetch("/api/generate-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anthropicKey: apiKey,
        resumeText,
        company: form.company,
        role: form.role,
        contactName: form.contactName,
        jobDescription: form.jobDescription,
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    const app: Application = { ...data.application, email: form.email, notes: form.notes };
    const updated = upsertApplication(app);
    refresh(updated);
    toast(`Email generated for ${form.company}. Status: Draft.`);
  };

  const handleManualAdd = (form: {
    company: string; role: string; contactName: string;
    email: string; emailContent: string; notes: string;
  }) => {
    const app = createApplication(form);
    const updated = upsertApplication(app);
    refresh(updated);
    toast(`Application for ${form.company} added.`);
  };

  // ── Action map for cards ─────────────────────────────────────────────────
  const actionMap: Record<string, { action: NextAction; reason: string }> = {};
  dashboard?.suggestedActions.forEach((sa) => {
    actionMap[sa.applicationId] = { action: sa.action, reason: sa.reason };
  });

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-zinc-800 border border-zinc-700 text-white text-sm px-4 py-2 rounded-full shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView("dashboard")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
              view === "dashboard" ? "bg-violet-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <LayoutDashboard size={14} />
            Dashboard
          </button>
          <button
            onClick={() => setView("list")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
              view === "list" ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <List size={14} />
            Applications
            {apps.length > 0 && (
              <span className="ml-1 bg-zinc-600 text-xs px-1.5 py-0.5 rounded-full">
                {apps.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {loading && <Loader2 size={16} className="text-violet-400 animate-spin" />}
          <button
            onClick={() => setNewFormOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Plus size={15} />
            New Application
          </button>
        </div>
      </div>

      {/* ── Dashboard View ──────────────────────────────────────────────── */}
      {view === "dashboard" && dashboard && (
        <div className="space-y-5">
          <InsightsPanel insights={dashboard.insights} />
          <FollowUpPanel
            decisions={dashboard.followUpDecisions}
            onGenerateFollowUp={handleGenerateFollowUpById}
          />

          {dashboard.suggestedActions.length > 0 && (
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5">
              <h3 className="font-semibold text-white text-sm mb-3 flex items-center gap-2">
                <RefreshCw size={15} className="text-violet-400" />
                Suggested Actions
              </h3>
              <div className="space-y-1.5">
                {dashboard.suggestedActions.slice(0, 6).map((sa) => (
                  <div key={sa.applicationId} className="flex items-center gap-3 text-sm bg-zinc-800/40 rounded-lg px-3 py-2">
                    <span className="font-medium text-white w-28 truncate">{sa.company}</span>
                    <span className="text-zinc-400 text-xs flex-1">{sa.role}</span>
                    <span className="text-violet-400 font-medium text-xs">{sa.action}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {apps.length === 0 && (
            <div className="text-center py-16 text-zinc-500">
              <LayoutDashboard size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-base">No applications yet.</p>
              <p className="text-sm mt-1">
                Click{" "}
                <button className="text-violet-400 underline" onClick={() => setNewFormOpen(true)}>
                  New Application
                </button>{" "}
                to get started.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── List View ────────────────────────────────────────────────────── */}
      {view === "list" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company, role, contact..."
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl pl-9 pr-3 py-2 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex gap-1 flex-wrap">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFilter(f.value)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    filter === f.value
                      ? "bg-violet-600 text-white"
                      : "bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-700"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 text-xs text-zinc-500">
              <Filter size={12} />
              {visible.length} shown
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="text-center py-16 text-zinc-500">
              <p>No applications match your filter.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((app) => (
                <ApplicationCard
                  key={app.id}
                  app={app}
                  nextAction={actionMap[app.id]?.action}
                  actionReason={actionMap[app.id]?.reason}
                  followUpEmail={followUpEmails[app.id]}
                  gmailReady={!!gmailUser && !!appPassword}
                  onDelete={handleDelete}
                  onMarkSent={handleMarkSent}
                  onSendEmail={handleSendEmail}
                  onLogReply={handleLogReply}
                  onGenerateFollowUp={handleGenerateFollowUp}
                  onStatusChange={(app, status) => {
                    const updated = { ...app, status, updatedAt: new Date().toISOString() };
                    const list = upsertApplication(updated);
                    refresh(list);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Application Form */}
      <NewApplicationForm
        open={newFormOpen}
        onClose={() => setNewFormOpen(false)}
        onGenerate={handleAIGenerate}
        onManual={handleManualAdd}
        resumeText={resumeText}
        apiKey={apiKey}
      />
    </div>
  );
}
