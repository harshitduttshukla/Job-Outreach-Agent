"use client";

import { differenceInDays, parseISO, format } from "date-fns";
import {
  Bell, RefreshCw, Clock, Send, MessageCircle,
  Calendar, XCircle, CheckCircle, FileText, Star,
} from "lucide-react";
import type { Application, ApplicationStatus } from "@/types/crm";

// ─── Status config ─────────────────────────────────────────────────────────

const STATUS_META: Record<ApplicationStatus, { label: string; color: string; bg: string }> = {
  draft:       { label: "Draft",        color: "text-zinc-400",   bg: "bg-zinc-700/40"        },
  sent:        { label: "Sent",         color: "text-blue-400",   bg: "bg-blue-500/10"        },
  replied:     { label: "Replied",      color: "text-amber-400",  bg: "bg-amber-500/10"       },
  interview:   { label: "Interview",    color: "text-emerald-400",bg: "bg-emerald-500/10"     },
  rejected:    { label: "Rejected",     color: "text-red-400",    bg: "bg-red-500/10"         },
  no_response: { label: "No Response",  color: "text-zinc-500",   bg: "bg-zinc-700/30"        },
};

function fmt(ts: string | null) {
  if (!ts) return "";
  try { return format(parseISO(ts), "MMM d"); }
  catch { return ""; }
}

function daysSince(ts: string | null): number {
  if (!ts) return 0;
  try { return differenceInDays(new Date(), parseISO(ts)); }
  catch { return 0; }
}

function daysUntil(ts: string | null): number {
  if (!ts) return 0;
  try { return differenceInDays(parseISO(ts), new Date()); }
  catch { return 0; }
}

// ─── Application row ───────────────────────────────────────────────────────

function AppRow({
  app, action, actionLabel, actionColor, onAction,
}: {
  app: Application;
  action?: () => void;
  actionLabel?: string;
  actionColor?: string;
  onAction?: (app: Application) => void;
}) {
  const meta = STATUS_META[app.status];
  const ds   = daysSince(app.lastContacted);
  const du   = daysUntil(app.followUpDue);

  return (
    <div className="flex items-center gap-3 bg-zinc-800/40 border border-zinc-800 rounded-xl px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-white truncate">{app.company}</span>
          <span className="text-xs text-zinc-500">{app.role}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${meta.color} ${meta.bg}`}>
            {meta.label}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-1 text-[11px] text-zinc-500">
          {app.contactName && <span>{app.contactName}</span>}
          {app.email       && <span className="truncate">{app.email}</span>}
          {app.dateApplied && <span className="flex items-center gap-1"><Calendar size={9} />Sent {fmt(app.dateApplied)}</span>}
          {ds > 0          && <span className="flex items-center gap-1"><Clock size={9} />{ds}d ago</span>}
          {du > 0 && app.status === "sent" && (
            <span className="text-amber-400/70">FU in {du}d</span>
          )}
          {du <= 0 && app.followUpDue && app.status === "sent" && (
            <span className="text-orange-400">FU overdue!</span>
          )}
          <span className="text-zinc-600">FU#{app.followUpCount}/2</span>
        </div>
      </div>

      {action && actionLabel && (
        <button
          onClick={() => { action(); onAction?.(app); }}
          className={`shrink-0 px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${actionColor}`}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

// ─── Section ───────────────────────────────────────────────────────────────

function Section({
  icon: Icon, iconColor, title, badge, badgeColor, items, emptyMsg, renderRow,
}: {
  icon: React.ElementType;
  iconColor: string;
  title: string;
  badge?: number;
  badgeColor?: string;
  items: Application[];
  emptyMsg: string;
  renderRow: (app: Application) => React.ReactNode;
}) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Icon size={15} className={iconColor} />
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {badge != null && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ml-1 ${badgeColor}`}>
            {badge}
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-600 italic">{emptyMsg}</p>
      ) : (
        <div className="space-y-2">
          {items.map(app => (
            <div key={app.id}>{renderRow(app)}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main ──────────────────────────────────────────────────────────────────

export function FollowUpsTab({
  apps,
  onGenerate,
  onStatusChange,
}: {
  apps: Application[];
  onGenerate: (applicationId: string) => void;
  onStatusChange: (app: Application, status: "interview" | "rejected") => void;
}) {
  const today = new Date();

  // Categorize every app
  const drafts       = apps.filter(a => a.status === "draft");
  const followupDue  = apps.filter(a =>
    (a.status === "sent" || a.status === "no_response") &&
    a.followUpCount < 2 &&
    a.followUpDue &&
    today > parseISO(a.followUpDue)
  );
  const waiting      = apps.filter(a =>
    (a.status === "sent" || a.status === "no_response") &&
    (!a.followUpDue || today <= parseISO(a.followUpDue))
  );
  const active       = apps.filter(a => a.status === "replied" || a.status === "interview");
  const maxedOut     = apps.filter(a =>
    (a.status === "sent" || a.status === "no_response") &&
    a.followUpCount >= 2
  );
  const rejected     = apps.filter(a => a.status === "rejected");

  if (apps.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-zinc-500 gap-3">
        <Bell size={36} className="opacity-20" />
        <p className="text-base font-medium text-zinc-400">No applications tracked yet</p>
        <p className="text-sm">Add applications from AI Job Search or the Applications tab.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {[
          { label: "Draft",       count: drafts.length,      color: "text-zinc-400"   },
          { label: "Follow-up Due",count: followupDue.length, color: "text-orange-400" },
          { label: "Waiting",     count: waiting.length,     color: "text-blue-400"   },
          { label: "Active",      count: active.length,      color: "text-emerald-400"},
          { label: "Max Reached", count: maxedOut.length,    color: "text-red-400"    },
          { label: "Rejected",    count: rejected.length,    color: "text-zinc-500"   },
        ].map(s => (
          <div key={s.label} className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
            <p className={`text-lg font-bold ${s.color}`}>{s.count}</p>
            <p className="text-[10px] text-zinc-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Follow-ups due NOW */}
      <Section
        icon={Bell} iconColor="text-orange-400"
        title="Follow-ups Due Now"
        badge={followupDue.length}
        badgeColor="bg-orange-500/20 text-orange-400"
        items={followupDue}
        emptyMsg="No follow-ups overdue. Check back after 5-7 days from sending."
        renderRow={(app) => (
          <AppRow
            app={app}
            actionLabel="Generate"
            actionColor="bg-orange-500/10 text-orange-400 border-orange-500/30 hover:bg-orange-500/20"
            action={() => onGenerate(app.id)}
          />
        )}
      />

      {/* Drafts not sent yet */}
      {drafts.length > 0 && (
        <Section
          icon={FileText} iconColor="text-zinc-400"
          title="Drafts — Not Sent Yet"
          badge={drafts.length}
          badgeColor="bg-zinc-700 text-zinc-400"
          items={drafts}
          emptyMsg=""
          renderRow={(app) => (
            <AppRow
              app={app}
              actionLabel="Go to Apps"
              actionColor="bg-zinc-700/60 text-zinc-300 border-zinc-600 hover:bg-zinc-700"
            />
          )}
        />
      )}

      {/* Waiting for reply */}
      <Section
        icon={Clock} iconColor="text-blue-400"
        title="Waiting for Reply"
        badge={waiting.length}
        badgeColor="bg-blue-500/20 text-blue-400"
        items={waiting}
        emptyMsg="No emails currently waiting. Send some emails first."
        renderRow={(app) => (
          <AppRow app={app} />
        )}
      />

      {/* Active conversations */}
      {active.length > 0 && (
        <Section
          icon={MessageCircle} iconColor="text-emerald-400"
          title="Active Conversations"
          badge={active.length}
          badgeColor="bg-emerald-500/20 text-emerald-400"
          items={active}
          emptyMsg=""
          renderRow={(app) => (
            <AppRow
              app={app}
              actionLabel={app.status === "replied" ? "Mark Interview" : "Preparing"}
              actionColor="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
              action={() => app.status === "replied" ? onStatusChange(app, "interview") : undefined}
            />
          )}
        />
      )}

      {/* Max follow-ups reached */}
      {maxedOut.length > 0 && (
        <Section
          icon={XCircle} iconColor="text-red-400"
          title="Max Follow-ups Reached — Consider Moving On"
          badge={maxedOut.length}
          badgeColor="bg-red-500/20 text-red-400"
          items={maxedOut}
          emptyMsg=""
          renderRow={(app) => (
            <AppRow
              app={app}
              actionLabel="Mark Rejected"
              actionColor="bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20"
              action={() => onStatusChange(app, "rejected")}
            />
          )}
        />
      )}

      {/* Rejected */}
      {rejected.length > 0 && (
        <Section
          icon={CheckCircle} iconColor="text-zinc-500"
          title="Rejected / Closed"
          badge={rejected.length}
          badgeColor="bg-zinc-700/60 text-zinc-500"
          items={rejected}
          emptyMsg=""
          renderRow={(app) => <AppRow app={app} />}
        />
      )}
    </div>
  );
}
