"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Loader2 } from "lucide-react";

import { Sidebar, type TabId }   from "@/components/layout/Sidebar";
import { OverviewTab }            from "@/components/tabs/OverviewTab";
import { ApplicationsTab }        from "@/components/tabs/ApplicationsTab";
import { FollowUpsTab }           from "@/components/tabs/FollowUpsTab";
import { SearchTab }              from "@/components/tabs/SearchTab";
import { SettingsTab }            from "@/components/tabs/SettingsTab";
import { ProjectsTab }            from "@/components/tabs/ProjectsTab";
import { ProjectTrackerTab }      from "@/components/tabs/ProjectTrackerTab";
import { NewApplicationForm }     from "@/components/crm/NewApplicationForm";

import { loadApplications, loadProjects, upsertApplication, deleteApplication } from "@/lib/storage";
import { createApplication, markAsSent, buildDashboardOutput, now } from "@/lib/crm-engine";
import type {
  Application, ApplicationStatus, AppType,
  CRMDashboardOutput, NextAction,
} from "@/types/crm";
import type { JobLead, JobType } from "@/lib/ai-client";
import type { InboxReply }       from "@/app/api/check-inbox/route";

const TAB_LABELS: Record<TabId, string> = {
  overview:           "Overview",
  jobs:               "Job Applications",
  internships:        "Internship Applications",
  "find-jobs":        "Find Jobs",
  "find-internships": "Find Internships",
  projects:           "New Project",
  "project-tracker":  "Project Tracker",
  followups:          "Follow-ups",
  settings:           "Settings",
};

export default function Home() {
  // ── Config ───────────────────────────────────────────────────────────────
  const [resumeText,     setResumeText]     = useState("");
  const [resumeBase64,   setResumeBase64]   = useState("");
  const [resumeFilename, setResumeFilename] = useState("");
  const [resumeChars,    setResumeChars]    = useState(0);
  const [parsing,        setParsing]        = useState(false);
  const [apiKey,         setApiKey]         = useState("");
  const [gmailUser,      setGmailUser]      = useState("");
  const [appPassword,    setAppPassword]    = useState("");
  const [tavilyKey,      setTavilyKey]      = useState("");

  // ── CRM ──────────────────────────────────────────────────────────────────
  const [apps,           setApps]           = useState<Application[]>([]);
  const [dashboard,      setDashboard]      = useState<CRMDashboardOutput | null>(null);
  const [followUpEmails, setFollowUpEmails] = useState<Record<string, string>>({});
  const [newFormOpen,    setNewFormOpen]    = useState(false);
  const [newFormType,    setNewFormType]    = useState<AppType>("job");
  const [loading,        setLoading]        = useState(false);

  // ── UI ───────────────────────────────────────────────────────────────────
  const [activeTab,         setActiveTab]         = useState<TabId>("settings");
  const [sidebarCollapsed,  setSidebarCollapsed]  = useState(false);
  const [toast,             setToast]             = useState("");
  const autoCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  }, []);

  useEffect(() => {
    const loaded = loadApplications();
    setApps(loaded);
    setDashboard(buildDashboardOutput(loaded));
    if (loaded.length > 0) setActiveTab("overview");
  }, []);

  const refresh = useCallback((updated: Application[]) => {
    setApps(updated);
    setDashboard(buildDashboardOutput(updated));
  }, []);

  // Auto inbox poll every 5 min when Gmail is set
  useEffect(() => {
    if (!gmailUser || !appPassword) return;
    autoCheckRef.current = setInterval(() => handleCheckInbox().catch(() => {}), 5 * 60 * 1000);
    return () => { if (autoCheckRef.current) clearInterval(autoCheckRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gmailUser, appPassword, apps]);

  // ── Resume ────────────────────────────────────────────────────────────────
  const handleResumeUpload = useCallback(async (file: File) => {
    setParsing(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res  = await fetch("/api/parse-resume", { method: "POST", body: form });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setResumeText(data.text);
      setResumeFilename(data.filename);
      setResumeChars(data.chars);
      const reader = new FileReader();
      reader.onload = () => setResumeBase64((reader.result as string).split(",")[1] ?? "");
      reader.readAsDataURL(file);
      showToast(`Resume parsed: ${data.chars.toLocaleString()} chars extracted`);
    } catch (e) { showToast(`${e instanceof Error ? e.message : "Parse failed"}`); }
    finally     { setParsing(false); }
  }, [showToast]);

  // ── CRM handlers ──────────────────────────────────────────────────────────
  const handleDelete      = (id: string)     => { refresh(deleteApplication(id)); showToast("Deleted."); };
  const handleMarkSent    = (app: Application) => { refresh(upsertApplication(markAsSent(app))); showToast(`${app.company} marked as sent.`); };
  const handleStatusChange = (app: Application, status: ApplicationStatus) => {
    refresh(upsertApplication({ ...app, status, updatedAt: now() }));
    showToast(`${app.company} marked as ${status}.`);
  };

  const handleSendEmail = async (app: Application) => {
    if (!gmailUser || !appPassword) { showToast("Add Gmail credentials in Settings."); return; }
    if (!app.email) { showToast("No recipient email on this application."); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ application: app, senderEmail: gmailUser, appPassword, resumeBase64: resumeBase64 || undefined, resumeFilename: resumeFilename || undefined }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      refresh(upsertApplication(data.application));
      showToast(`Email sent to ${app.email}`);
    } catch (e) { showToast(`${e instanceof Error ? e.message : "Send failed"}`); }
    finally     { setLoading(false); }
  };

  const handleLogReply = async (app: Application, replyContent: string) => {
    if (!apiKey) { showToast("Add API key in Settings to analyze replies."); return; }
    setLoading(true);
    try {
      const res  = await fetch(`/api/applications/${app.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: app.id, replyContent, anthropicKey: apiKey, application: app }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      refresh(upsertApplication(data.application));
      showToast(`Reply classified as "${data.analysis.classification}"`);
    } catch (e) { showToast(`${e instanceof Error ? e.message : "Error"}`); }
    finally     { setLoading(false); }
  };

  const handleAnalyzeReply = async (applicationId: string, replyContent: string) => {
    const app = apps.find(a => a.id === applicationId);
    if (app) await handleLogReply(app, replyContent);
  };

  const handleGenerateFollowUp = async (app: Application) => {
    if (!apiKey) { showToast("Add API key in Settings."); return; }
    setLoading(true);
    try {
      const res  = await fetch(`/api/applications/${app.id}/followup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ anthropicKey: apiKey, application: app }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setFollowUpEmails(prev => ({ ...prev, [app.id]: data.followUpEmail }));
      refresh(upsertApplication(data.application));
      showToast(`Follow-up generated for ${app.company}`);
    } catch (e) { showToast(`${e instanceof Error ? e.message : "Error"}`); }
    finally     { setLoading(false); }
  };

  const handleGenerateFollowUpById = (id: string) => {
    const app = apps.find(a => a.id === id);
    if (app) handleGenerateFollowUp(app);
  };

  const handleCheckInbox = useCallback(async (): Promise<InboxReply[]> => {
    if (!gmailUser || !appPassword) return [];
    const res  = await fetch("/api/check-inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gmailUser, appPassword, applications: apps }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    return (data.replies ?? []) as InboxReply[];
  }, [gmailUser, appPassword, apps]);

  const handleAIGenerate = async (form: {
    company: string; role: string; contactName: string; email: string;
    jobDescription: string; notes: string;
  }) => {
    const res  = await fetch("/api/generate-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anthropicKey: apiKey, resumeText,
        jobType: newFormType === "internship" ? "internship" : "fulltime",
        ...form,
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    const app: Application = { ...data.application, email: form.email, notes: form.notes, appType: newFormType };
    refresh(upsertApplication(app));
    showToast(`Email generated for ${form.company}`);
  };

  const handleManualAdd = (form: {
    company: string; role: string; contactName: string; email: string;
    emailContent: string; notes: string;
  }) => {
    const app = createApplication({ ...form, appType: newFormType });
    refresh(upsertApplication(app));
    showToast(`Application for ${form.company} added`);
  };

  const handleLeadAdded = useCallback((lead: JobLead & { application?: Application; emailContent?: string }, appType: AppType) => {
    const app = lead.application
      ? { ...lead.application, appType }
      : createApplication({
          company: lead.company, role: lead.role,
          contactName: lead.contactName, email: lead.email,
          emailContent: lead.emailContent ?? "",
          appType,
        });
    refresh(upsertApplication({ ...app, email: lead.email }));
  }, [refresh]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const actionMap: Record<string, { action: NextAction; reason: string }> = {};
  dashboard?.suggestedActions.forEach(sa => { actionMap[sa.applicationId] = { action: sa.action, reason: sa.reason }; });

  const jobApps       = apps.filter(a => (a.appType ?? "job") === "job");
  const internApps    = apps.filter(a => a.appType === "internship");
  const followUpDue   = dashboard?.followUpDecisions.filter(d => d.recommendation === "send").length ?? 0;
  const seenCompanies = apps.map(a => a.company);
  const projectCount  = loadProjects().length;

  const gmailOk = !!gmailUser && !!appPassword;

  const commonAppTabProps = {
    actionMap, followUpEmails, gmailReady: gmailOk,
    onDelete: handleDelete, onMarkSent: handleMarkSent,
    onSendEmail: handleSendEmail, onLogReply: handleLogReply,
    onGenerateFollowUp: handleGenerateFollowUp,
    onStatusChange: handleStatusChange,
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-white overflow-hidden">
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-zinc-800 border border-zinc-700 text-white text-sm px-5 py-2.5 rounded-full shadow-2xl">
          {toast}
        </div>
      )}

      <Sidebar
        active={activeTab}
        onSelect={setActiveTab}
        jobCount={jobApps.length}
        internCount={internApps.length}
        followUpCount={followUpDue}
        projectCount={projectCount}
        collapsed={sidebarCollapsed}
        onCollapse={setSidebarCollapsed}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="border-b border-zinc-800 px-6 py-3.5 flex items-center justify-between shrink-0">
          <div>
            <h1 className="text-sm font-semibold text-white">{TAB_LABELS[activeTab]}</h1>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              {activeTab === "overview"          && `${apps.length} total applications tracked`}
              {activeTab === "jobs"               && `${jobApps.length} job applications`}
              {activeTab === "internships"        && `${internApps.length} internship applications`}
              {activeTab === "find-jobs"          && "Searching recently funded startups globally and in India"}
              {activeTab === "find-internships"   && "Finding internship openings at startups"}
              {activeTab === "projects"           && "Generate idea, write abstract, find professors, send emails"}
              {activeTab === "project-tracker"    && `${projectCount} project${projectCount !== 1 ? "s" : ""} tracked`}
              {activeTab === "followups"          && `${followUpDue} follow-ups overdue`}
              {activeTab === "settings"           && "Configure resume, API keys, and Gmail"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {loading && <Loader2 size={15} className="text-violet-400 animate-spin" />}
            {!resumeText && activeTab !== "settings" && (
              <button onClick={() => setActiveTab("settings")} className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-lg hover:bg-amber-500/20 transition-colors">
                Upload resume to start
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {activeTab === "overview" && (
            <OverviewTab
              dashboard={dashboard}
              gmailUser={gmailUser}
              appPassword={appPassword}
              onNavigate={tab => {
                if (tab === "applications") setActiveTab("jobs");
                else setActiveTab(tab);
              }}
              onAnalyzeReply={handleAnalyzeReply}
              onCheckInbox={handleCheckInbox}
            />
          )}

          {activeTab === "jobs" && (
            <ApplicationsTab
              apps={jobApps}
              {...commonAppTabProps}
              onNew={() => { setNewFormType("job"); setNewFormOpen(true); }}
            />
          )}

          {activeTab === "internships" && (
            <ApplicationsTab
              apps={internApps}
              {...commonAppTabProps}
              onNew={() => { setNewFormType("internship"); setNewFormOpen(true); }}
            />
          )}

          {activeTab === "followups" && (
            <FollowUpsTab
              apps={apps}
              onGenerate={handleGenerateFollowUpById}
              onStatusChange={handleStatusChange}
            />
          )}

          {activeTab === "find-jobs" && (
            <SearchTab
              resumeText={resumeText}
              apiKey={apiKey}
              tavilyKey={tavilyKey}
              jobType="fulltime"
              seenCompanies={seenCompanies}
              onLeadAdded={lead => handleLeadAdded(lead, "job")}
              onShowToast={showToast}
            />
          )}

          {activeTab === "find-internships" && (
            <SearchTab
              resumeText={resumeText}
              apiKey={apiKey}
              tavilyKey={tavilyKey}
              jobType="internship"
              seenCompanies={seenCompanies}
              onLeadAdded={lead => handleLeadAdded(lead, "internship")}
              onShowToast={showToast}
            />
          )}

          {activeTab === "projects" && (
            <ProjectsTab
              resumeText={resumeText}
              resumeBase64={resumeBase64}
              resumeFilename={resumeFilename}
              apiKey={apiKey}
              tavilyKey={tavilyKey}
              gmailUser={gmailUser}
              appPassword={appPassword}
              onShowToast={showToast}
            />
          )}

          {activeTab === "project-tracker" && (
            <ProjectTrackerTab
              onNavigateToProjects={() => setActiveTab("projects")}
            />
          )}

          {activeTab === "settings" && (
            <SettingsTab
              resumeFilename={resumeFilename}
              resumeChars={resumeChars}
              resumeText={resumeText}
              apiKey={apiKey}
              gmailUser={gmailUser}
              appPassword={appPassword}
              tavilyKey={tavilyKey}
              parsing={parsing}
              onResumeUpload={handleResumeUpload}
              onResumeTextChange={t => { setResumeText(t); setResumeChars(t.length); setResumeFilename(t ? "manual-paste" : ""); }}
              onApiKeyChange={setApiKey}
              onGmailUserChange={setGmailUser}
              onAppPasswordChange={setAppPassword}
              onTavilyKeyChange={setTavilyKey}
            />
          )}
        </main>
      </div>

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
