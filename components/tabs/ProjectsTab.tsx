"use client";

import { useState, useRef, useCallback } from "react";
import {
  FlaskConical, Loader2, ChevronRight, Check,
  Download, Send, Trash2, Plus, X, RefreshCw,
  CheckCircle, Mail, User, Building2,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { loadProjects, upsertProject, deleteProject } from "@/lib/storage";
import type { ProjectRecord, ProjectIdea, Professor } from "@/types/crm";

// ─── Step indicator ────────────────────────────────────────────────────────

function Steps({ current }: { current: number }) {
  const steps = ["Ideate", "Select & Abstract", "Find Professors", "Send Emails"];
  return (
    <div className="flex items-center gap-0 mb-6">
      {steps.map((s, i) => (
        <div key={s} className="flex items-center">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            i + 1 === current ? "bg-violet-600/20 text-violet-400 border border-violet-500/30"
            : i + 1 < current  ? "text-emerald-400"
            : "text-zinc-600"
          }`}>
            {i + 1 < current ? <CheckCircle size={12} /> : <span className="w-4 h-4 rounded-full border flex items-center justify-center text-[9px] border-current">{i + 1}</span>}
            <span>{s}</span>
          </div>
          {i < steps.length - 1 && <ChevronRight size={12} className="text-zinc-700 mx-1" />}
        </div>
      ))}
    </div>
  );
}

// ─── Idea card ─────────────────────────────────────────────────────────────

function IdeaCard({ idea, selected, onSelect }: { idea: ProjectIdea; selected: boolean; onSelect: () => void }) {
  return (
    <div
      onClick={onSelect}
      className={`cursor-pointer rounded-2xl border p-4 transition-all ${
        selected
          ? "border-violet-500/60 bg-violet-600/10"
          : "border-zinc-800 bg-zinc-900 hover:border-zinc-700"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-semibold text-white">{idea.title}</h4>
        {selected && <CheckCircle size={14} className="text-violet-400 shrink-0 mt-0.5" />}
      </div>
      <p className="text-xs text-zinc-400 mt-2 leading-relaxed">{idea.summary}</p>
      <div className="mt-3 space-y-1">
        <p className="text-[11px] text-zinc-500">
          <span className="text-zinc-400 font-medium">Inspired by:</span> {idea.inspiration}
        </p>
        <p className="text-[11px] text-zinc-500">
          <span className="text-zinc-400 font-medium">What is new:</span> {idea.novelty}
        </p>
      </div>
    </div>
  );
}

// ─── Professor card ────────────────────────────────────────────────────────

function ProfessorCard({
  prof, onEdit, onEmailChange, onSend, sending, sent,
}: {
  prof: Professor;
  onEdit: (emailContent: string) => void;
  onEmailChange: (email: string) => void;
  onSend: () => void;
  sending: boolean;
  sent: boolean;
}) {
  const [expanded,   setExpanded]   = useState(false);
  const [editEmail,  setEditEmail]  = useState(false);
  const [emailInput, setEmailInput] = useState(prof.email ?? "");

  const handleEmailSave = () => {
    onEmailChange(emailInput.trim());
    setEditEmail(false);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">{prof.name}</p>
          <p className="text-xs text-zinc-400">{prof.department} - {prof.college}</p>
          {prof.researchAreas && (
            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">{prof.researchAreas}</p>
          )}
          {/* Profile link */}
          {prof.profileUrl && (
            <a
              href={prof.profileUrl.startsWith("http") ? prof.profileUrl : `https://${prof.profileUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-violet-400 hover:underline mt-1 inline-block"
            >
              View faculty profile
            </a>
          )}
        </div>
      </div>

      {/* Email section */}
      <div className="bg-zinc-800/50 rounded-xl px-3 py-2.5 space-y-2">
        {prof.email && !editEmail ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <CheckCircle size={11} className="text-emerald-400 shrink-0" />
              <span className="text-xs text-emerald-300 font-mono">{prof.email}</span>
              {prof.emailSource && (
                <span className="text-[10px] text-zinc-500">· {prof.emailSource}</span>
              )}
            </div>
            <button
              onClick={() => { setEditEmail(true); setEmailInput(prof.email); }}
              className="text-[10px] text-zinc-500 hover:text-zinc-300 shrink-0"
            >
              Edit
            </button>
          </div>
        ) : editEmail ? (
          <div className="space-y-1.5">
            <input
              type="email"
              value={emailInput}
              onChange={e => setEmailInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleEmailSave()}
              placeholder="professor@college.ac.in"
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-violet-500 font-mono"
              autoFocus
            />
            <div className="flex gap-2">
              <button onClick={handleEmailSave} className="text-[10px] text-emerald-400 hover:text-emerald-300">Save</button>
              <button onClick={() => setEditEmail(false)} className="text-[10px] text-zinc-500 hover:text-zinc-300">Cancel</button>
            </div>
          </div>
        ) : (
          // No email found — prompt manual entry
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-amber-400">No email found automatically</span>
            </div>
            <p className="text-[10px] text-zinc-500 leading-relaxed">
              Visit the{" "}
              {prof.profileUrl ? (
                <a
                  href={prof.profileUrl.startsWith("http") ? prof.profileUrl : `https://${prof.profileUrl}`}
                  target="_blank" rel="noopener noreferrer"
                  className="text-violet-400 hover:underline"
                >faculty profile page</a>
              ) : "college faculty directory"}{" "}
              to find their email, then enter it below:
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleEmailSave()}
                placeholder="professor@college.ac.in"
                className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-violet-500 font-mono"
              />
              <button
                onClick={handleEmailSave}
                disabled={!emailInput.trim()}
                className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs rounded-lg transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Email draft */}
      {prof.emailContent && (
        <div>
          <button
            onClick={() => setExpanded(v => !v)}
            className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            {expanded ? "Hide" : "Preview"} draft email
          </button>
          {expanded && (
            <div className="mt-2">
              <textarea
                defaultValue={prof.emailContent}
                onChange={e => onEdit(e.target.value)}
                rows={7}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-300 font-mono leading-relaxed focus:outline-none focus:border-violet-500 resize-none"
              />
            </div>
          )}
        </div>
      )}

      {/* Send button */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-zinc-600">
          {sent ? "" : !prof.email ? "Enter email above to enable sending" : `Sends to: ${prof.email}`}
        </span>
        {sent ? (
          <span className="text-xs text-emerald-400 flex items-center gap-1">
            <CheckCircle size={12} /> Email sent
          </span>
        ) : (
          <button
            onClick={onSend}
            disabled={sending || !prof.email}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/80 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium rounded-lg transition-colors"
          >
            {sending ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
            {sending ? "Sending..." : "Send Email"}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main Projects Tab ─────────────────────────────────────────────────────

export function ProjectsTab({
  resumeText,
  resumeBase64,
  resumeFilename,
  apiKey,
  tavilyKey,
  gmailUser,
  appPassword,
  onShowToast,
}: {
  resumeText: string;
  resumeBase64: string;
  resumeFilename: string;
  apiKey: string;
  tavilyKey: string;
  gmailUser: string;
  appPassword: string;
  onShowToast: (msg: string) => void;
}) {
  // ── State ─────────────────────────────────────────────────────────────────
  const [projects,  setProjects]  = useState<ProjectRecord[]>(() => loadProjects());
  const [activeId,  setActiveId]  = useState<string | null>(null);
  const [step,      setStep]      = useState(1);
  const [loading,   setLoading]   = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");

  // Step 1 inputs
  const [domains,           setDomains]           = useState<string[]>([]);
  const [domainInput,       setDomainInput]       = useState("");
  const [userAbstract,      setUserAbstract]      = useState("");

  // Step 2
  const [ideas,             setIdeas]             = useState<ProjectIdea[]>([]);
  const [selectedIdx,       setSelectedIdx]       = useState<number | null>(null);
  const [generatedAbstract, setGeneratedAbstract] = useState("");
  const [abstractPdf,       setAbstractPdf]       = useState("");

  // Step 3
  const [collegeInput,  setCollegeInput]  = useState("");
  const [colleges,      setColleges]      = useState<string[]>([]);
  const [professors,    setProfessors]    = useState<Professor[]>([]);
  const [sendingId,     setSendingId]     = useState<string | null>(null);
  const [noTavilyNote, setNoTavilyNote]  = useState("");
  const [sentIds,       setSentIds]       = useState<Set<string>>(new Set());

  const activeProject = projects.find(p => p.id === activeId);
  const currentIdRef  = useRef<string | null>(activeId);

  // Persist current session as a ProjectRecord in localStorage
  const persistProject = useCallback((overrides: Partial<ProjectRecord> = {}) => {
    const id  = currentIdRef.current ?? uuidv4();
    if (!currentIdRef.current) currentIdRef.current = id;

    const existing = loadProjects().find(p => p.id === id);
    const record: ProjectRecord = {
      id,
      domains:           overrides.domains          ?? domains,
      userAbstractInput: overrides.userAbstractInput ?? userAbstract,
      ideas:             overrides.ideas             ?? ideas,
      selectedIdeaIndex: overrides.selectedIdeaIndex !== undefined ? overrides.selectedIdeaIndex : selectedIdx,
      abstract:          overrides.abstract          ?? generatedAbstract,
      abstractPdfBase64: overrides.abstractPdfBase64 ?? abstractPdf,
      colleges:          overrides.colleges          ?? colleges,
      professors:        overrides.professors        ?? professors,
      status:            overrides.status            ?? (
        professors.filter(p => p.sent).length > 0 ? "sent"
        : professors.length > 0                   ? "professors_found"
        : abstractPdf                             ? "abstract_ready"
        : generatedAbstract                       ? "abstract_pending"
        : ideas.length > 0                        ? "idea_pending"
        : "idea_pending"
      ),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    upsertProject(record);
    setProjects(loadProjects());
    return record;
  }, [domains, userAbstract, ideas, selectedIdx, generatedAbstract, abstractPdf, colleges, professors]);

  // ── Helpers ───────────────────────────────────────────────────────────────

  const addDomain = () => {
    const d = domainInput.trim();
    if (d && !domains.includes(d)) setDomains(v => [...v, d]);
    setDomainInput("");
  };

  const addCollege = () => {
    const c = collegeInput.trim();
    if (c && !colleges.includes(c)) setColleges(v => [...v, c]);
    setCollegeInput("");
  };

  const inputCls = "w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-violet-500";

  // ── Step 1: Generate ideas ────────────────────────────────────────────────

  const handleGenerateIdeas = async () => {
    if (!apiKey)         { onShowToast("Add OpenRouter or Gemini API key in Settings."); return; }
    if (!domains.length) { onShowToast("Add at least one domain."); return; }
    setLoading(true);
    setLoadingMsg("Generating project ideas inspired by top research...");
    try {
      const res  = await fetch("/api/projects/generate-ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domains, userAbstractInput: userAbstract, anthropicKey: apiKey }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setIdeas(data.ideas);
      persistProject({ ideas: data.ideas, status: "idea_pending" });
      setStep(2);
    } catch (e) { onShowToast(`Error: ${e instanceof Error ? e.message : "Failed"}`); }
    finally     { setLoading(false); setLoadingMsg(""); }
  };

  // ── Step 2a: Generate abstract ────────────────────────────────────────────

  const handleGenerateAbstract = async () => {
    if (selectedIdx === null) { onShowToast("Select a project idea first."); return; }
    setLoading(true);
    setLoadingMsg("Writing formal abstract...");
    try {
      const res  = await fetch("/api/projects/generate-abstract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: ideas[selectedIdx],
          domains,
          resumeText: resumeText || undefined,
          anthropicKey: apiKey,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setGeneratedAbstract(data.abstract);
      persistProject({ abstract: data.abstract, selectedIdeaIndex: selectedIdx, status: "abstract_pending" });
    } catch (e) { onShowToast(`Error: ${e instanceof Error ? e.message : "Failed"}`); }
    finally     { setLoading(false); setLoadingMsg(""); }
  };

  // ── Step 2b: Generate PDF ─────────────────────────────────────────────────

  const handleGeneratePdf = async () => {
    if (!generatedAbstract) { onShowToast("Generate the abstract first."); return; }
    setLoading(true);
    setLoadingMsg("Creating PDF...");
    try {
      const res  = await fetch("/api/projects/generate-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: ideas[selectedIdx!]?.title ?? "Project",
          abstract: generatedAbstract,
          domains,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setAbstractPdf(data.pdfBase64);
      persistProject({ abstractPdfBase64: data.pdfBase64, status: "abstract_ready" });
      onShowToast("PDF generated!");
    } catch (e) { onShowToast(`Error: ${e instanceof Error ? e.message : "Failed"}`); }
    finally     { setLoading(false); setLoadingMsg(""); }
  };

  const downloadPdf = () => {
    if (!abstractPdf) return;
    const link = document.createElement("a");
    link.href  = `data:application/pdf;base64,${abstractPdf}`;
    link.download = `${(ideas[selectedIdx!]?.title ?? "Abstract").replace(/\s+/g, "_")}.pdf`;
    link.click();
  };

  // ── Step 3: Find professors ───────────────────────────────────────────────

  const handleFindProfessors = async (college: string) => {
    if (!apiKey)              { onShowToast("Add OpenRouter or Gemini API key in Settings."); return; }
    if (!generatedAbstract)   { onShowToast("Generate the abstract first (Step 2)."); return; }
    setLoading(true);
    setLoadingMsg(`Finding professors at ${college}...`);
    try {
      const res  = await fetch("/api/projects/find-professors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          college,
          domains,
          abstract: generatedAbstract,
          resumeText: resumeText || undefined,
          anthropicKey: apiKey,
          tavilyKey: tavilyKey || undefined,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      const merged = [...professors, ...data.professors];
      setProfessors(merged);
      persistProject({ professors: merged, colleges, status: "professors_found" });
      if (data.note) setNoTavilyNote(data.note);
      else setNoTavilyNote("");
      const foundCount = (data.professors as Array<{email:string}>).filter(p => p.email).length;
      onShowToast(`Found ${data.professors.length} professors at ${college} (${foundCount} with emails)`);
    } catch (e) { onShowToast(`Error: ${e instanceof Error ? e.message : "Failed"}`); }
    finally     { setLoading(false); setLoadingMsg(""); }
  };

  // ── Step 4: Send professor email ──────────────────────────────────────────

  const handleSendProfessorEmail = async (prof: Professor, idx: number) => {
    if (!gmailUser || !appPassword) { onShowToast("Add Gmail credentials in Settings."); return; }
    if (!prof.email)                { onShowToast(`No email found for ${prof.name}.`); return; }
    setSendingId(`${idx}`);
    try {
      const res = await fetch("/api/projects/send-professor-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          professor: prof,
          senderEmail: gmailUser,
          appPassword,
          resumeBase64:   resumeBase64   || undefined,
          resumeFilename: resumeFilename || undefined,
          abstractPdfBase64: abstractPdf || undefined,
          projectTitle: ideas[selectedIdx!]?.title,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setSentIds(v => new Set([...v, `${idx}`]));
      // Mark professor as sent in persisted record
      const updatedProfs = professors.map((p, i) => i === idx ? { ...p, sent: true } : p);
      setProfessors(updatedProfs);
      persistProject({ professors: updatedProfs, status: "sent" });
      onShowToast(`Email sent to ${prof.name}!`);
    } catch (e) { onShowToast(`Error: ${e instanceof Error ? e.message : "Send failed"}`); }
    finally     { setSendingId(null); }
  };

  const updateProfEmail = (idx: number, emailContent: string) => {
    setProfessors(v => v.map((p, i) => i === idx ? { ...p, emailContent } : p));
  };

  const updateProfEmailAddress = (idx: number, email: string) => {
    setProfessors(v => v.map((p, i) => i === idx ? { ...p, email, emailSource: "manually entered" } : p));
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Projects - Professor Outreach</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Generate a research project idea, write the abstract as PDF, find relevant professors, and send mentorship requests.
          </p>
        </div>
      </div>

      <Steps current={step} />

      {/* ── STEP 1: Ideation ──────────────────────────────────────────────── */}
      {step === 1 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <FlaskConical size={14} className="text-violet-400" />
            Step 1 - Define Your Research Domains
          </h3>

          {/* Domain input */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Domains / Fields</label>
            <div className="flex gap-2">
              <input
                value={domainInput}
                onChange={e => setDomainInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addDomain()}
                placeholder="e.g. Machine Learning, NLP, Computer Vision..."
                className={inputCls}
              />
              <button onClick={addDomain} className="px-3 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-xl transition-colors">
                <Plus size={14} />
              </button>
            </div>
            {domains.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {domains.map(d => (
                  <span key={d} className="flex items-center gap-1 bg-violet-500/20 text-violet-400 border border-violet-500/30 text-xs px-2 py-0.5 rounded-full">
                    {d}
                    <button onClick={() => setDomains(v => v.filter(x => x !== d))}>
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Optional existing abstract */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">
              Existing idea or abstract (optional - helps AI build on it)
            </label>
            <textarea
              value={userAbstract}
              onChange={e => setUserAbstract(e.target.value)}
              placeholder="If you already have a rough idea or abstract, paste it here. Otherwise leave empty for fully AI-generated ideas."
              rows={4}
              className={`${inputCls} resize-none`}
            />
          </div>

          <button
            onClick={handleGenerateIdeas}
            disabled={loading || !domains.length || !apiKey}
            className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-xl transition-colors"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <FlaskConical size={15} />}
            {loading ? loadingMsg : "Generate Project Ideas"}
          </button>
        </div>
      )}

      {/* ── STEP 2: Select + Abstract ──────────────────────────────────────── */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(1)} className="text-xs text-zinc-500 hover:text-white transition-colors">
              Back to Step 1
            </button>
          </div>

          {/* Ideas grid */}
          <div>
            <p className="text-xs text-zinc-400 mb-3">Select the project idea you want to develop:</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {ideas.map((idea, i) => (
                <IdeaCard
                  key={i}
                  idea={idea}
                  selected={selectedIdx === i}
                  onSelect={() => setSelectedIdx(i)}
                />
              ))}
            </div>
            <button
              onClick={handleGenerateIdeas}
              disabled={loading}
              className="mt-3 flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <RefreshCw size={11} /> Generate different ideas
            </button>
          </div>

          {/* Abstract generation */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Generate Abstract</h3>
            <div className="flex gap-3 flex-wrap">
              <button
                onClick={handleGenerateAbstract}
                disabled={loading || selectedIdx === null}
                className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-xl transition-colors"
              >
                {loading && loadingMsg.includes("abstract") ? <Loader2 size={14} className="animate-spin" /> : <FlaskConical size={14} />}
                {loading && loadingMsg.includes("abstract") ? "Writing..." : "Generate Abstract"}
              </button>
              {generatedAbstract && (
                <>
                  <button
                    onClick={handleGeneratePdf}
                    disabled={loading}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors"
                  >
                    {loading && loadingMsg.includes("PDF") ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                    {loading && loadingMsg.includes("PDF") ? "Creating PDF..." : abstractPdf ? "Regenerate PDF" : "Generate PDF"}
                  </button>
                  {abstractPdf && (
                    <button
                      onClick={downloadPdf}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600/80 hover:bg-emerald-500 text-white text-sm font-medium rounded-xl transition-colors"
                    >
                      <Download size={14} /> Download PDF
                    </button>
                  )}
                </>
              )}
            </div>

            {generatedAbstract && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Generated Abstract (editable)</label>
                <textarea
                  value={generatedAbstract}
                  onChange={e => setGeneratedAbstract(e.target.value)}
                  rows={10}
                  className={`${inputCls} resize-y font-mono text-xs leading-relaxed`}
                />
                {abstractPdf && (
                  <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
                    <CheckCircle size={11} /> PDF ready - will be attached to professor emails
                  </p>
                )}
              </div>
            )}
          </div>

          {generatedAbstract && (
            <button
              onClick={() => setStep(3)}
              className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium rounded-xl transition-colors"
            >
              Find Professors <ChevronRight size={15} />
            </button>
          )}
        </div>
      )}

      {/* ── STEP 3: Find Professors ────────────────────────────────────────── */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setStep(2)} className="text-xs text-zinc-500 hover:text-white transition-colors">
              Back to Step 2
            </button>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Building2 size={14} className="text-blue-400" />
              Search Professors at Colleges
            </h3>
            <p className="text-xs text-zinc-400">
              Add college names (IIT Bombay, IIT Delhi, IISc Bangalore, NIT Trichy, etc.) and the AI will find professors in your domain.
            </p>

            <div className="flex gap-2">
              <input
                value={collegeInput}
                onChange={e => setCollegeInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addCollege()}
                placeholder="e.g. IIT Bombay, IIT Delhi, IISc Bangalore..."
                className={inputCls}
              />
              <button onClick={addCollege} className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-xl transition-colors shrink-0">
                <Plus size={14} />
              </button>
            </div>

            {colleges.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {colleges.map(c => (
                  <div key={c} className="flex items-center gap-2">
                    <span className="flex items-center gap-1 bg-blue-500/20 text-blue-400 border border-blue-500/30 text-xs px-2 py-0.5 rounded-full">
                      {c}
                      <button onClick={() => setColleges(v => v.filter(x => x !== c))}>
                        <X size={10} />
                      </button>
                    </span>
                    <button
                      onClick={() => handleFindProfessors(c)}
                      disabled={loading}
                      className="text-xs text-blue-400 hover:underline disabled:opacity-40"
                    >
                      {loading && loadingMsg.includes(c) ? "Searching..." : "Find Professors"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {noTavilyNote && (
            <div className={`border rounded-xl p-3 text-xs space-y-1 ${
              tavilyKey
                ? "bg-amber-500/5 border-amber-500/20 text-zinc-400"
                : "bg-blue-500/5 border-blue-500/20 text-zinc-400"
            }`}>
              <p className={`font-medium ${tavilyKey ? "text-amber-400" : "text-blue-400"}`}>
                {tavilyKey
                  ? "Tavily active — some emails not publicly listed online"
                  : "No Tavily key — using Claude training data only"}
              </p>
              <p>{noTavilyNote}</p>
              {!tavilyKey && (
                <p className="text-zinc-500">Add a free Tavily key in Settings for better email discovery.</p>
              )}
            </div>
          )}

          {professors.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-zinc-400">{professors.length} professors found</p>
                <button
                  onClick={() => setStep(4)}
                  className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium rounded-xl transition-colors"
                >
                  Review & Send <ChevronRight size={14} />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {professors.map((prof, i) => (
                  <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-xl p-3">
                    <p className="text-sm font-medium text-white">{prof.name}</p>
                    <p className="text-xs text-zinc-400">{prof.department}</p>
                    <p className="text-xs text-zinc-500">{prof.college}</p>
                    {prof.email
                      ? <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1"><CheckCircle size={9} />{prof.email}</p>
                      : <p className="text-[11px] text-zinc-600 mt-1">No email found</p>
                    }
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── STEP 4: Send Emails ────────────────────────────────────────────── */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <button onClick={() => setStep(3)} className="text-xs text-zinc-500 hover:text-white transition-colors">
              Back to Step 3
            </button>
            <div className="text-xs text-zinc-500">
              {sentIds.size}/{professors.length} emails sent
              {!gmailUser || !appPassword ? " - Add Gmail credentials in Settings" : ""}
            </div>
          </div>

          {!abstractPdf && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-xs text-amber-400">
              PDF not yet generated. Go back to Step 2 to generate the abstract PDF - it will be attached to every email.
            </div>
          )}

          <div className="space-y-3">
            {professors.map((prof, i) => (
              <ProfessorCard
                key={i}
                prof={prof}
                sent={sentIds.has(`${i}`)}
                sending={sendingId === `${i}`}
                onEdit={content => updateProfEmail(i, content)}
                onEmailChange={email => updateProfEmailAddress(i, email)}
                onSend={() => handleSendProfessorEmail(professors[i], i)}
              />
            ))}
          </div>

          {professors.length === 0 && (
            <div className="text-center py-10 text-zinc-500">
              <User size={32} className="mx-auto mb-2 opacity-20" />
              <p>No professors found. Go back to Step 3 to search.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
