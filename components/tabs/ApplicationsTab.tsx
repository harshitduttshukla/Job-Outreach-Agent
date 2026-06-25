"use client";

import { useState } from "react";
import { Search, Filter, Plus } from "lucide-react";
import { ApplicationCard } from "@/components/crm/ApplicationCard";
import type { Application, ApplicationStatus, NextAction } from "@/types/crm";

const FILTERS: { label: string; value: ApplicationStatus | "all" }[] = [
  { label: "All",         value: "all"         },
  { label: "Draft",       value: "draft"       },
  { label: "Sent",        value: "sent"        },
  { label: "Replied",     value: "replied"     },
  { label: "Interview",   value: "interview"   },
  { label: "No Response", value: "no_response" },
  { label: "Rejected",    value: "rejected"    },
];

export function ApplicationsTab({
  apps, actionMap, followUpEmails, gmailReady,
  onDelete, onMarkSent, onSendEmail, onLogReply, onGenerateFollowUp, onStatusChange, onNew,
}: {
  apps: Application[];
  actionMap: Record<string, { action: NextAction; reason: string }>;
  followUpEmails: Record<string, string>;
  gmailReady: boolean;
  onDelete: (id: string) => void;
  onMarkSent: (app: Application) => void;
  onSendEmail: (app: Application) => void;
  onLogReply: (app: Application, reply: string) => void;
  onGenerateFollowUp: (app: Application) => void;
  onStatusChange: (app: Application, status: ApplicationStatus) => void;
  onNew: () => void;
}) {
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  const [search, setSearch] = useState("");

  const visible = apps.filter((a) => {
    const matchFilter = filter === "all" || a.status === filter;
    const q = search.toLowerCase();
    const matchSearch = !q ||
      a.company.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      a.contactName.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-52">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, role, contact, email..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500"
          />
        </div>
        <div className="flex gap-1 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === f.value
                  ? "bg-violet-600 text-white"
                  : "bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-xs text-zinc-500 flex items-center gap-1"><Filter size={11} />{visible.length} shown</span>
          <button onClick={onNew} className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium rounded-lg transition-colors">
            <Plus size={13} />New
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="text-center py-20 text-zinc-500">
          {apps.length === 0 ? (
            <>
              <p className="text-base font-medium text-zinc-400">No applications yet</p>
              <p className="text-sm mt-1"><button onClick={onNew} className="text-violet-400 underline">Add one manually</button> or use AI Job Search.</p>
            </>
          ) : <p>No applications match this filter.</p>}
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
              gmailReady={gmailReady}
              onDelete={onDelete}
              onMarkSent={onMarkSent}
              onSendEmail={onSendEmail}
              onLogReply={onLogReply}
              onGenerateFollowUp={onGenerateFollowUp}
              onStatusChange={onStatusChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
