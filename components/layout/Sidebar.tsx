"use client";

import {
  LayoutDashboard, Briefcase, GraduationCap,
  Search, Bell, Settings, Zap, ChevronLeft,
  ChevronRight, FlaskConical, BookOpen, ClipboardList,
} from "lucide-react";

export type TabId =
  | "overview"
  | "jobs"
  | "internships"
  | "find-jobs"
  | "find-internships"
  | "projects"
  | "project-tracker"
  | "followups"
  | "settings";

const GROUPS = [
  {
    label: "Dashboard",
    tabs: [
      { id: "overview" as TabId,         label: "Overview",           Icon: LayoutDashboard },
    ],
  },
  {
    label: "Track",
    tabs: [
      { id: "jobs" as TabId,             label: "Job Applications",   Icon: Briefcase       },
      { id: "internships" as TabId,      label: "Internships",        Icon: GraduationCap   },
      { id: "project-tracker" as TabId,  label: "Project Tracker",    Icon: ClipboardList   },
      { id: "followups" as TabId,        label: "Follow-ups",         Icon: Bell            },
    ],
  },
  {
    label: "Discover",
    tabs: [
      { id: "find-jobs" as TabId,        label: "Find Jobs",          Icon: Search          },
      { id: "find-internships" as TabId, label: "Find Internships",   Icon: BookOpen        },
    ],
  },
  {
    label: "More",
    tabs: [
      { id: "projects" as TabId,         label: "New Project",        Icon: FlaskConical    },
      { id: "settings" as TabId,         label: "Settings",           Icon: Settings        },
    ],
  },
];

export function Sidebar({
  active, onSelect, jobCount, internCount, followUpCount, projectCount, collapsed, onCollapse,
}: {
  active: TabId;
  onSelect: (id: TabId) => void;
  jobCount: number;
  internCount: number;
  followUpCount: number;
  projectCount: number;
  collapsed: boolean;
  onCollapse: (v: boolean) => void;
}) {
  const badges: Partial<Record<TabId, number>> = {
    jobs:             jobCount,
    internships:      internCount,
    followups:        followUpCount,
    "project-tracker": projectCount,
  };

  return (
    <aside className={`relative flex flex-col border-r border-zinc-800 bg-zinc-950 shrink-0 transition-all duration-200 ${collapsed ? "w-14" : "w-52"}`}>
      {/* Logo */}
      <div className={`flex items-center gap-2.5 px-3 py-4 border-b border-zinc-800 ${collapsed ? "justify-center" : ""}`}>
        <div className="w-7 h-7 bg-violet-600 rounded-lg flex items-center justify-center shrink-0">
          <Zap size={14} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-xs font-bold text-white leading-tight">Job Outreach</p>
            <p className="text-[10px] text-zinc-500 leading-tight">AI CRM</p>
          </div>
        )}
      </div>

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto p-2 space-y-3">
        {GROUPS.map(group => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-[9px] font-semibold text-zinc-600 uppercase tracking-widest px-2 mb-1">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.tabs.map(({ id, label, Icon }) => {
                const badge = badges[id];
                const isActive = active === id;
                return (
                  <button
                    key={id}
                    onClick={() => onSelect(id)}
                    title={collapsed ? label : undefined}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors relative ${
                      isActive
                        ? "bg-violet-600/20 text-violet-400 border border-violet-500/30"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-800/60"
                    } ${collapsed ? "justify-center" : ""}`}
                  >
                    <Icon size={15} className="shrink-0" />
                    {!collapsed && <span className="flex-1 text-left truncate">{label}</span>}
                    {!collapsed && badge != null && badge > 0 && (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${
                        id === "followups" ? "bg-orange-500/20 text-orange-400" : "bg-zinc-700 text-zinc-400"
                      }`}>{badge}</span>
                    )}
                    {collapsed && badge != null && badge > 0 && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-orange-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={() => onCollapse(!collapsed)}
        className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-zinc-800 border border-zinc-700 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors z-10"
      >
        {collapsed ? <ChevronRight size={11} /> : <ChevronLeft size={11} />}
      </button>
    </aside>
  );
}
