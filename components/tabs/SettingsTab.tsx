"use client";

import { useRef, useState } from "react";
import {
  Upload, CheckCircle, X, Eye, EyeOff,
  Key, Mail, Search, Loader2, FileText,
} from "lucide-react";

export function SettingsTab({
  resumeFilename, resumeChars, resumeText,
  apiKey, gmailUser, appPassword, tavilyKey, parsing,
  onResumeUpload, onResumeTextChange,
  onApiKeyChange, onGmailUserChange, onAppPasswordChange,
  onTavilyKeyChange,
}: {
  resumeFilename: string;
  resumeChars: number;
  resumeText: string;
  apiKey: string;
  gmailUser: string;
  appPassword: string;
  tavilyKey: string;
  parsing: boolean;
  onResumeUpload: (file: File) => void;
  onResumeTextChange: (text: string) => void;
  onApiKeyChange: (v: string) => void;
  onGmailUserChange: (v: string) => void;
  onAppPasswordChange: (v: string) => void;
  onTavilyKeyChange: (v: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [showPass, setShowPass] = useState(false);
  const [showAnth, setShowAnth] = useState(false);

  const inp = "w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-violet-500 transition-colors";

  function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 pb-1 border-b border-zinc-800">
          <Icon size={15} className="text-violet-400" />
          <h3 className="text-sm font-semibold text-white">{title}</h3>
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-2xl">

      {/* Resume */}
      <Section title="Resume" icon={FileText}>
        <div
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) onResumeUpload(f); }}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileRef.current?.click()}
          className="border-2 border-dashed border-zinc-800 hover:border-violet-500 rounded-xl p-6 text-center cursor-pointer transition-colors group"
        >
          {parsing ? (
            <div className="flex items-center justify-center gap-2">
              <Loader2 size={16} className="animate-spin text-violet-400" />
              <span className="text-sm text-zinc-400">Parsing resume...</span>
            </div>
          ) : resumeFilename ? (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <CheckCircle size={15} className="text-emerald-400" />
              <span className="text-sm text-zinc-300">{resumeFilename}</span>
              <span className="text-xs text-zinc-500">({resumeChars.toLocaleString()} chars extracted)</span>
              <button
                onClick={(e) => { e.stopPropagation(); onResumeTextChange(""); }}
                className="text-zinc-600 hover:text-red-400 ml-1"
              >
                <X size={13} />
              </button>
            </div>
          ) : (
            <>
              <Upload size={22} className="mx-auto mb-2 text-zinc-600 group-hover:text-violet-400 transition-colors" />
              <p className="text-sm text-zinc-400">Drop resume here or <span className="text-violet-400">click to browse</span></p>
              <p className="text-xs text-zinc-600 mt-1">PDF, DOCX, or TXT — text extracted server-side</p>
            </>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onResumeUpload(f); }}
          className="hidden"
        />
        <details>
          <summary className="text-xs text-zinc-500 cursor-pointer hover:text-zinc-300 select-none">
            Or paste resume text manually
          </summary>
          <textarea
            value={resumeText}
            onChange={(e) => onResumeTextChange(e.target.value)}
            placeholder="Paste your full resume text here..."
            rows={8}
            className="mt-2 w-full bg-zinc-900/80 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-violet-500 resize-y font-mono"
          />
          {resumeText && (
            <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
              <CheckCircle size={11} /> {resumeText.length.toLocaleString()} characters
            </p>
          )}
        </details>
      </Section>

      {/* OpenRouter / Gemini */}
      <Section title="OpenRouter / Gemini API Key" icon={Key}>
        <label className="block text-xs text-zinc-500 mb-1.5">
          Used for: email generation, reply analysis, follow-up drafting, lead matching, project ideation, abstract writing, professor email drafting
        </label>
        <div className="relative">
          <input
            type={showAnth ? "text" : "password"}
            value={apiKey}
            onChange={(e) => onApiKeyChange(e.target.value)}
            placeholder="sk-or-v1-... or AQ. / AIzaSy..."
            className={`${inp} pr-10`}
          />
          <button type="button" onClick={() => setShowAnth(v => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
            {showAnth ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        <p className="text-xs text-zinc-600 mt-1">
          Get yours at{" "}
          <a href="https://openrouter.ai" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">
            openrouter.ai
          </a>
        </p>
        {apiKey && (
          <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
            <CheckCircle size={11} /> API key set ({apiKey.startsWith("AIza") || apiKey.startsWith("AQ.") ? "Gemini" : "OpenRouter"})
          </p>
        )}
      </Section>

      {/* Gmail */}
      <Section title="Gmail — Send and Monitor Emails" icon={Mail}>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">Your Gmail Address</label>
            <input
              type="email"
              value={gmailUser}
              onChange={(e) => onGmailUserChange(e.target.value)}
              placeholder="you@gmail.com"
              className={inp}
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-500 mb-1.5">App Password (16 chars)</label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={appPassword}
                onChange={(e) => onAppPasswordChange(e.target.value)}
                placeholder="xxxx xxxx xxxx xxxx"
                className={`${inp} pr-10`}
              />
              <button type="button" onClick={() => setShowPass(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
        </div>
        <div className="bg-blue-500/5 border border-blue-500/15 rounded-xl p-3 text-xs text-zinc-500 space-y-1">
          <p className="font-medium text-blue-400">How to get a Gmail App Password:</p>
          <ol className="list-decimal list-inside space-y-0.5">
            <li>Go to <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">myaccount.google.com - Security</a></li>
            <li>Enable <strong className="text-zinc-400">2-Step Verification</strong></li>
            <li>Search "App Passwords" - create one named "Job Agent"</li>
            <li>Paste the 16-character code above</li>
          </ol>
          <p className="text-zinc-600 mt-1">Same password works for sending (SMTP) and reading replies (IMAP).</p>
        </div>
        {gmailUser && appPassword && (
          <p className="text-xs text-emerald-400 flex items-center gap-1">
            <CheckCircle size={11} /> Gmail ready
          </p>
        )}
      </Section>

      {/* Tavily */}
      <Section title="Tavily API Key — Optional, Recommended" icon={Search}>
        {/* What works without Tavily */}
        <div className="bg-zinc-800/60 border border-zinc-700 rounded-xl p-3 space-y-2 text-xs">
          <p className="font-medium text-zinc-300">What works WITHOUT Tavily (free, no key needed):</p>
          <ul className="space-y-1 text-zinc-500">
            <li className="flex items-start gap-1.5"><span className="text-emerald-400 mt-0.5">✓</span> Job and internship search via Claude training data</li>
            <li className="flex items-start gap-1.5"><span className="text-emerald-400 mt-0.5">✓</span> Project idea generation and abstract writing</li>
            <li className="flex items-start gap-1.5"><span className="text-emerald-400 mt-0.5">✓</span> Professor search via Claude knowledge (name, department, profile URL)</li>
            <li className="flex items-start gap-1.5"><span className="text-emerald-400 mt-0.5">✓</span> Email drafting for professors</li>
            <li className="flex items-start gap-1.5"><span className="text-amber-400 mt-0.5">~</span> Professor emails: Claude gives known emails; you paste from their profile page for others</li>
          </ul>
          <p className="font-medium text-zinc-300 mt-2">What Tavily ADDS (better results):</p>
          <ul className="space-y-1 text-zinc-500">
            <li className="flex items-start gap-1.5"><span className="text-blue-400 mt-0.5">+</span> Real-time job postings from TechCrunch, Crunchbase, Inc42, YourStory funding news</li>
            <li className="flex items-start gap-1.5"><span className="text-blue-400 mt-0.5">+</span> Professor emails extracted from actual faculty pages (Indian college sites use JavaScript — plain HTTP fetch gets empty HTML, Tavily's headless browser renders the page and finds the email)</li>
          </ul>
        </div>
        <input
          type="password"
          value={tavilyKey}
          onChange={(e) => onTavilyKeyChange(e.target.value)}
          placeholder="tvly-... (optional)"
          className={inp}
        />
        <p className="text-xs text-zinc-600 mt-1">
          Free tier: 1,000 searches/month at{" "}
          <a href="https://tavily.com" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">
            tavily.com
          </a>{" "}· Sign up takes 30 seconds
        </p>
        {tavilyKey
          ? <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1"><CheckCircle size={11} />Tavily connected — real-time web search enabled</p>
          : <p className="text-xs text-zinc-500 mt-1">Not set — agent works without it, Tavily improves job search freshness and professor email accuracy</p>
        }
      </Section>
    </div>
  );
}
