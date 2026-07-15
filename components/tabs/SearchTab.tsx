"use client";

import { useState } from "react";
import {
  Search, Loader2, RefreshCw, Plus, ExternalLink,
  Star, Building2, Mail, CheckCircle, MessageSquare,
  TrendingUp, Users,
} from "lucide-react";
import type { JobLead, JobType } from "@/lib/ai-client";

interface ResumeProfile {
  targetRoles: string[]; topSkills: string[];
  yearsExperience: number; seniority: string;
  industries: string[]; summary: string;
}

const FUNDING_COLORS: Record<string, string> = {
  "Series A": "bg-blue-500/20 text-blue-400",
  "Series B": "bg-violet-500/20 text-violet-400",
  "Series C": "bg-purple-500/20 text-purple-400",
  "Seed":     "bg-amber-500/20 text-amber-400",
  "YC":       "bg-orange-500/20 text-orange-400",
  "Public":   "bg-emerald-500/20 text-emerald-400",
};

function LeadCard({ lead, onAdd, adding }: { lead: JobLead; onAdd: (l: JobLead) => void; adding: boolean }) {
  const [showCopy, setShowCopy] = useState(false);
  const stars     = Math.round(Math.max(1, Math.min(5, (lead.relevanceScore ?? 5) / 2)));
  const fundingCls = FUNDING_COLORS[lead.fundingStage] ?? "bg-zinc-700/60 text-zinc-400";

  const copyEmail = () => {
    navigator.clipboard.writeText(lead.email);
    setShowCopy(true);
    setTimeout(() => setShowCopy(false), 2000);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-2xl p-5 flex flex-col gap-3 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-white">{lead.company}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${fundingCls}`}>
              {lead.fundingStage}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">{lead.role}</p>
        </div>
        <div className="flex gap-0.5 shrink-0">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} size={10} className={i < stars ? "text-amber-400 fill-amber-400" : "text-zinc-700"} />
          ))}
        </div>
      </div>

      {/* Why it matches */}
      <p className="text-xs text-zinc-400 leading-relaxed">{lead.reason}</p>

      {/* Contact block */}
      <div className="bg-zinc-800/60 rounded-xl px-3 py-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-white">{lead.contactName}</p>
            <p className="text-[11px] text-zinc-500">{lead.contactTitle}</p>
          </div>
          {lead.linkedinUrl && (
            <a href={lead.linkedinUrl} target="_blank" rel="noopener noreferrer"
              className="text-[10px] text-blue-400 hover:underline flex items-center gap-1">
              <Users size={10} /> LinkedIn
            </a>
          )}
        </div>

        {/* Real email — found via web search */}
        <div className="flex items-center gap-2 flex-wrap">
          <Mail size={10} className="text-emerald-400 shrink-0" />
          <span className="text-xs text-emerald-300 font-mono">{lead.email}</span>
          <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded-full flex items-center gap-1">
            <CheckCircle size={8} /> Found via web
          </span>
          <button onClick={copyEmail} className="text-[10px] text-zinc-500 hover:text-zinc-300 ml-auto">
            {showCopy ? "Copied!" : "Copy"}
          </button>
        </div>

        {lead.emailSource && (
          <p className="text-[10px] text-zinc-600">Source: {lead.emailSource}</p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800">
        <div className="flex items-center gap-3">
          {lead.jobPostingUrl && (
            <a href={lead.jobPostingUrl} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition-colors">
              <ExternalLink size={10} /> Source
            </a>
          )}
        </div>
        <button
          onClick={() => onAdd(lead)}
          disabled={adding}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600/80 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
        >
          {adding ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />}
          {adding ? "Adding..." : "Add to CRM"}
        </button>
      </div>
    </div>
  );
}

export function SearchTab({
  resumeText, apiKey, tavilyKey, jobType, seenCompanies, onLeadAdded, onShowToast,
}: {
  resumeText: string;
  apiKey: string;
  tavilyKey: string;
  jobType: JobType;
  seenCompanies: string[];
  onLeadAdded: (lead: JobLead) => void;
  onShowToast: (msg: string) => void;
}) {
  const [leads,        setLeads]        = useState<JobLead[]>([]);
  const [profile,      setProfile]      = useState<ResumeProfile | null>(null);
  const [loading,      setLoading]      = useState(false);
  const [searchMethod, setSearchMethod] = useState("");
  const [addingId,     setAddingId]     = useState<string | null>(null);
  const [stage,        setStage]        = useState("");

  const handleSearch = async () => {
    if (!apiKey)     { onShowToast("Add your OpenRouter or Gemini API key in Settings."); return; }
    if (!resumeText) { onShowToast("Upload your resume in Settings first."); return; }
    setLoading(true);
    setLeads([]);
    setStage(tavilyKey ? "Searching TechCrunch, Crunchbase, YC for recently funded companies..." : "Analyzing resume and matching companies...");
    try {
      const res = await fetch("/api/find-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          anthropicKey: apiKey,
          tavilyKey: tavilyKey || undefined,
          seenCompanies,
          jobType,
        }),
      });
      setStage("Extracting contacts and finding real emails...");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setLeads(data.leads ?? []);
      setProfile(data.profile ?? null);
      setSearchMethod(data.searchMethod ?? "");
      onShowToast(`Found ${(data.leads ?? []).length} leads with real emails`);
    } catch (e) {
      onShowToast(`Error: ${e instanceof Error ? e.message : "Search failed"}`);
    } finally {
      setLoading(false);
      setStage("");
    }
  };

  const handleAdd = async (lead: JobLead) => {
    const key = `${lead.company}-${lead.role}`;
    setAddingId(key);
    try {
      if (apiKey && resumeText) {
        const res = await fetch("/api/generate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            anthropicKey: apiKey, resumeText, jobType,
            company: lead.company, role: lead.role,
            contactName: lead.contactName,
          }),
        });
        const data = await res.json();
        if (!data.error) {
          onLeadAdded({ ...lead, ...data });
          onShowToast(`Email drafted for ${lead.company}`);
          return;
        }
      }
      onLeadAdded(lead);
      onShowToast(`${lead.company} added to CRM`);
    } catch {
      onLeadAdded(lead);
      onShowToast(`${lead.company} added to CRM`);
    } finally { setAddingId(null); }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-sm font-semibold text-white">AI Job Discovery</h3>
              <span className="text-xs text-zinc-500">
                {jobType === "internship" ? "Internship" : "Full-time"} search
              </span>
              {searchMethod && (
                <span className="text-[10px] bg-zinc-800 text-zinc-500 px-2 py-0.5 rounded-full">
                  {searchMethod === "tavily+claude" ? "Tavily + Claude" : "Claude"}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {tavilyKey
                ? "Searches TechCrunch, Crunchbase, YC, ProductHunt and company websites for recently funded startups, finds the founder or relevant hiring person, then locates their real email from public sources."
                : "Claude generates leads from known recently funded companies. Add a Tavily key in Settings for real-time search across funding news and company sites."}
            </p>

            {/* Profile pills */}
            {profile && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profile.targetRoles.map(r => (
                  <span key={r} className="text-xs bg-violet-500/20 text-violet-400 border border-violet-500/30 px-2 py-0.5 rounded-full">{r}</span>
                ))}
                {profile.topSkills.slice(0, 4).map(s => (
                  <span key={s} className="text-xs bg-zinc-800 text-zinc-400 border border-zinc-700 px-2 py-0.5 rounded-full">{s}</span>
                ))}
              </div>
            )}

            {/* Stats */}
            {leads.length > 0 && (
              <div className="mt-3 flex gap-4 text-xs">
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle size={11} /> {leads.length} leads with real emails
                </span>
                <span className="text-zinc-500 flex items-center gap-1">
                  <TrendingUp size={11} /> Sorted by relevance
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <button
              onClick={handleSearch}
              disabled={loading || !apiKey || !resumeText}
              className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-xl transition-colors"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              {loading ? "Searching..." : "Search Jobs"}
            </button>
            {leads.length > 0 && !loading && (
              <button onClick={handleSearch} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-zinc-400 hover:text-white border border-zinc-700 rounded-lg transition-colors">
                <RefreshCw size={11} /> Different results
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tavily tip */}
      {!tavilyKey && !loading && leads.length === 0 && (
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 text-xs text-zinc-400 space-y-1">
          <p className="font-medium text-blue-400">Add Tavily key for best results:</p>
          <p>Searches TechCrunch funding news, Crunchbase, YC batches, ProductHunt, and company websites in real-time to find recently funded startups and their founders' real emails.</p>
          <p className="text-zinc-500">Free tier: 1,000 searches/month at <a href="https://tavily.com" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">tavily.com</a></p>
        </div>
      )}

      {/* Loading with stage */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 size={28} className="text-violet-400 animate-spin" />
          <p className="text-sm text-zinc-400 text-center max-w-md">{stage}</p>
        </div>
      )}

      {/* Results */}
      {!loading && leads.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-4">
          {leads.map(lead => (
            <LeadCard
              key={`${lead.company}-${lead.role}`}
              lead={lead}
              onAdd={handleAdd}
              adding={addingId === `${lead.company}-${lead.role}`}
            />
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && leads.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500 gap-3">
          <Building2 size={36} className="opacity-20" />
          <p className="text-sm">Click Search Jobs to find recently funded opportunities</p>
          {!resumeText && <p className="text-xs text-amber-400">Upload your resume in Settings first</p>}
          {!apiKey    && <p className="text-xs text-red-400">Add your OpenRouter or Gemini API key in Settings</p>}
        </div>
      )}
    </div>
  );
}
