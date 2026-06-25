"use client";

import { useState } from "react";
import {
  FlaskConical, ChevronDown, ChevronUp, Trash2,
  CheckCircle, Clock, Send, MessageCircle, FileText,
  Users, ArrowRight, Download, Star,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { deleteProject, loadProjects, upsertProject } from "@/lib/storage";
import type { ProjectRecord, ProjectStatus } from "@/types/crm";

// ─── Status config ─────────────────────────────────────────────────────────

const STATUS_META: Record<ProjectStatus, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  idea_pending:      { label: "Ideas Generated",   color: "text-zinc-400",    bg: "bg-zinc-700/40",        icon: FlaskConical    },
  abstract_pending:  { label: "Idea Selected",     color: "text-amber-400",   bg: "bg-amber-500/10",       icon: FileText        },
  abstract_ready:    { label: "Abstract Ready",    color: "text-blue-400",    bg: "bg-blue-500/10",        icon: FileText        },
  professors_found:  { label: "Professors Found",  color: "text-violet-400",  bg: "bg-violet-500/10",      icon: Users           },
  sent:              { label: "Emails Sent",        color: "text-emerald-400", bg: "bg-emerald-500/10",     icon: Send            },
  replied:           { label: "Reply Received",    color: "text-amber-400",   bg: "bg-amber-500/10",       icon: MessageCircle   },
};

function fmt(ts: string) {
  try { return format(parseISO(ts), "MMM d, yyyy"); }
  catch { return ""; }
}

// ─── Single project card ──────────────────────────────────────────────────

function ProjectCard({
  project,
  onDelete,
  onDownloadPdf,
  onContinue,
}: {
  project: ProjectRecord;
  onDelete: (id: string) => void;
  onDownloadPdf: (project: ProjectRecord) => void;
  onContinue: (project: ProjectRecord) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const meta       = STATUS_META[project.status] ?? STATUS_META.idea_pending;
  const StatusIcon = meta.icon;

  // Derive title from selected idea
  const selectedIdea   = project.selectedIdeaIndex !== null
    ? project.ideas[project.selectedIdeaIndex]
    : null;
  const title          = selectedIdea?.title ?? "(No idea selected yet)";
  const totalProfs     = project.professors.length;
  const sentProfs      = project.professors.filter(p => p.sent).length;
  const repliedProfs   = 0; // could track replies per-professor in future

  return (
    <div className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-2xl p-5 transition-colors">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Domain badges */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {project.domains.map(d => (
              <span key={d} className="text-[10px] bg-violet-500/20 text-violet-400 border border-violet-500/30 px-2 py-0.5 rounded-full">
                {d}
              </span>
            ))}
          </div>

          {/* Title */}
          <h3 className="text-sm font-semibold text-white leading-snug">{title}</h3>

          {/* Status + date */}
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <span className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.color} ${meta.bg}`}>
              <StatusIcon size={9} />
              {meta.label}
            </span>
            {project.createdAt && (
              <span className="text-[11px] text-zinc-500">Created {fmt(project.createdAt)}</span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {project.abstractPdfBase64 && (
            <button
              onClick={() => onDownloadPdf(project)}
              title="Download Abstract PDF"
              className="p-1.5 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors"
            >
              <Download size={14} />
            </button>
          )}
          <button
            onClick={() => setExpanded(v => !v)}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg transition-colors"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <button
            onClick={() => onDelete(project.id)}
            className="p-1.5 text-zinc-600 hover:text-red-400 rounded-lg transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Progress pills */}
      <div className="flex items-center gap-2 mt-4 flex-wrap">
        {[
          { label: "Ideas",      done: project.ideas.length > 0         },
          { label: "Selected",   done: project.selectedIdeaIndex !== null },
          { label: "Abstract",   done: !!project.abstract               },
          { label: "PDF",        done: !!project.abstractPdfBase64      },
          { label: `${totalProfs} Professors`, done: totalProfs > 0     },
          { label: `${sentProfs} Sent`,       done: sentProfs > 0       },
        ].map(step => (
          <span
            key={step.label}
            className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border ${
              step.done
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                : "bg-zinc-800 text-zinc-600 border-zinc-700"
            }`}
          >
            {step.done ? <CheckCircle size={8} /> : <Clock size={8} />}
            {step.label}
          </span>
        ))}
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="mt-4 border-t border-zinc-800 pt-4 space-y-4">
          {/* Abstract preview */}
          {project.abstract && (
            <div>
              <p className="text-xs font-medium text-zinc-400 mb-1.5">Abstract</p>
              <p className="text-xs text-zinc-400 leading-relaxed line-clamp-4 bg-zinc-800/50 rounded-xl p-3">
                {project.abstract}
              </p>
            </div>
          )}

          {/* All ideas */}
          {project.ideas.length > 0 && (
            <div>
              <p className="text-xs font-medium text-zinc-400 mb-2">Project Ideas</p>
              <div className="space-y-2">
                {project.ideas.map((idea, i) => (
                  <div
                    key={i}
                    className={`rounded-xl px-3 py-2.5 border text-xs ${
                      project.selectedIdeaIndex === i
                        ? "bg-violet-600/10 border-violet-500/30 text-violet-300"
                        : "bg-zinc-800/40 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      {project.selectedIdeaIndex === i && <Star size={10} className="text-violet-400" />}
                      <span className="font-medium text-white text-[11px]">{idea.title}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">{idea.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Professors */}
          {project.professors.length > 0 && (
            <div>
              <p className="text-xs font-medium text-zinc-400 mb-2">Professors Contacted</p>
              <div className="space-y-1.5">
                {project.professors.map((prof, i) => (
                  <div key={i} className="flex items-center justify-between bg-zinc-800/40 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-white">{prof.name}</span>
                      <span className="text-[11px] text-zinc-500 ml-2">{prof.department}</span>
                      <span className="text-[11px] text-zinc-600 ml-1">· {prof.college}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {prof.email && (
                        <span className="text-[10px] text-zinc-500">{prof.email}</span>
                      )}
                      {prof.sent ? (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle size={8} /> Sent
                        </span>
                      ) : (
                        <span className="text-[10px] bg-zinc-700/60 text-zinc-500 border border-zinc-700 px-1.5 py-0.5 rounded-full">
                          Not sent
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Continue button */}
          <button
            onClick={() => onContinue(project)}
            className="flex items-center gap-1.5 text-xs text-violet-400 hover:text-violet-300 transition-colors"
          >
            <ArrowRight size={12} /> Continue this project in Projects tab
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main tracker ──────────────────────────────────────────────────────────

export function ProjectTrackerTab({
  onNavigateToProjects,
}: {
  onNavigateToProjects: () => void;
}) {
  const [projects, setProjects] = useState<ProjectRecord[]>(() => loadProjects());

  const handleDelete = (id: string) => {
    const updated = loadProjects().filter(p => p.id !== id);
    // save manually
    if (typeof window !== "undefined") {
      localStorage.setItem("job_outreach_projects_v1", JSON.stringify(updated));
    }
    setProjects(updated);
  };

  const handleDownloadPdf = (project: ProjectRecord) => {
    if (!project.abstractPdfBase64) return;
    const title = project.selectedIdeaIndex !== null
      ? project.ideas[project.selectedIdeaIndex]?.title ?? "Abstract"
      : "Abstract";
    const link      = document.createElement("a");
    link.href       = `data:application/pdf;base64,${project.abstractPdfBase64}`;
    link.download   = `${title.replace(/\s+/g, "_")}.pdf`;
    link.click();
  };

  // Stats
  const total        = projects.length;
  const withAbstract = projects.filter(p => !!p.abstract).length;
  const withPdf      = projects.filter(p => !!p.abstractPdfBase64).length;
  const totalProfs   = projects.reduce((sum, p) => sum + p.professors.length, 0);
  const totalSent    = projects.reduce((sum, p) => sum + p.professors.filter(pr => pr.sent).length, 0);

  return (
    <div className="space-y-5">
      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total Projects",       value: total,        color: "text-zinc-300"   },
          { label: "Abstracts Written",    value: withAbstract, color: "text-blue-400"   },
          { label: "PDFs Generated",       value: withPdf,      color: "text-violet-400" },
          { label: "Professors Found",     value: totalProfs,   color: "text-amber-400"  },
          { label: "Emails Sent",          value: totalSent,    color: "text-emerald-400"},
        ].map(s => (
          <div key={s.label} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] text-zinc-500 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Project list */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-zinc-500 gap-4">
          <FlaskConical size={40} className="opacity-20" />
          <div className="text-center">
            <p className="text-base font-medium text-zinc-400">No projects yet</p>
            <p className="text-sm mt-1">
              Go to{" "}
              <button onClick={onNavigateToProjects} className="text-violet-400 hover:underline">
                New Project
              </button>{" "}
              to generate a research idea, write an abstract, and email professors.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-500">{projects.length} project{projects.length !== 1 ? "s" : ""} tracked</p>
            <button
              onClick={onNavigateToProjects}
              className="flex items-center gap-1.5 text-xs text-violet-400 hover:text-violet-300 transition-colors"
            >
              <FlaskConical size={11} /> Start new project
            </button>
          </div>
          <div className="space-y-4">
            {projects.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                onDelete={handleDelete}
                onDownloadPdf={handleDownloadPdf}
                onContinue={onNavigateToProjects}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
