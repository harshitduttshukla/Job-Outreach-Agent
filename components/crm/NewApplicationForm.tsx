"use client";
import { useState } from "react";
import { Loader2, Sparkles, PlusCircle } from "lucide-react";
import { Modal } from "@/components/ui/modal";

interface FormState {
  company: string;
  role: string;
  contactName: string;
  email: string;
  jobDescription: string;
  notes: string;
}

export function NewApplicationForm({
  open,
  onClose,
  onGenerate,
  onManual,
  resumeText,
  apiKey,
}: {
  open: boolean;
  onClose: () => void;
  onGenerate: (form: FormState) => Promise<void>;
  onManual: (form: FormState & { emailContent: string }) => void;
  resumeText: string;
  apiKey: string;
}) {
  const [form, setForm] = useState<FormState>({
    company: "",
    role: "",
    contactName: "",
    email: "",
    jobDescription: "",
    notes: "",
  });
  const [emailContent, setEmailContent] = useState("");
  const [generating, setGenerating] = useState(false);
  const [mode, setMode] = useState<"generate" | "manual">("generate");

  const field = (key: keyof FormState) => ({
    value: form[key],
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await onGenerate(form);
      onClose();
    } finally {
      setGenerating(false);
    }
  };

  const handleManual = () => {
    onManual({ ...form, emailContent });
    onClose();
  };

  const inputCls =
    "w-full bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500";

  return (
    <Modal open={open} onClose={onClose} title="➕ New Application">
      <div className="space-y-4">
        {/* Mode toggle */}
        <div className="flex gap-2 bg-zinc-800/60 p-1 rounded-xl">
          <button
            onClick={() => setMode("generate")}
            className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              mode === "generate"
                ? "bg-violet-600 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Sparkles size={13} className="inline mr-1" />
            AI Generate Email
          </button>
          <button
            onClick={() => setMode("manual")}
            className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              mode === "manual"
                ? "bg-zinc-700 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <PlusCircle size={13} className="inline mr-1" />
            Enter Manually
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Company *</label>
            <input {...field("company")} placeholder="Stripe" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Role *</label>
            <input {...field("role")} placeholder="Software Engineer" className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Contact Name</label>
            <input {...field("contactName")} placeholder="Jane Smith" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Contact Email</label>
            <input {...field("email")} type="email" placeholder="jane@stripe.com" className={inputCls} />
          </div>
        </div>

        {mode === "generate" && (
          <>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Job Description (optional — improves email quality)
              </label>
              <textarea
                {...field("jobDescription")}
                placeholder="Paste job description here..."
                rows={4}
                className={`${inputCls} resize-none`}
              />
            </div>
            {!resumeText && (
              <p className="text-xs text-amber-400">
                ⚠️ Upload your resume on the main form for better email quality.
              </p>
            )}
            {!apiKey && (
              <p className="text-xs text-red-400">
                ⚠️ Enter your OpenRouter or Gemini API key to use AI generation.
              </p>
            )}
          </>
        )}

        {mode === "manual" && (
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Email Content *</label>
            <textarea
              value={emailContent}
              onChange={(e) => setEmailContent(e.target.value)}
              placeholder="Paste your email content here..."
              rows={6}
              className={`${inputCls} resize-none`}
            />
          </div>
        )}

        <div>
          <label className="block text-xs text-zinc-400 mb-1">Notes</label>
          <input {...field("notes")} placeholder="Any notes..." className={inputCls} />
        </div>

        <div className="flex gap-3 justify-end pt-1">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-zinc-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          {mode === "generate" ? (
            <button
              disabled={!form.company || !form.role || !apiKey || generating}
              onClick={handleGenerate}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
            >
              {generating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              {generating ? "Generating..." : "Generate & Add"}
            </button>
          ) : (
            <button
              disabled={!form.company || !form.role || !emailContent}
              onClick={handleManual}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
            >
              <PlusCircle size={14} />
              Add Application
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
