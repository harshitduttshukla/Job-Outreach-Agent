"use client";
import {
  BarChart2,
  Send,
  MessageCircle,
  Calendar,
  XCircle,
  Clock,
  TrendingUp,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import type { StatusInsights } from "@/types/crm";

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: string;
}) {
  return (
    <div className="bg-zinc-800/60 border border-zinc-700/60 rounded-xl p-4 flex items-center gap-3">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon size={18} />
      </div>
      <div>
        <div className="text-xl font-bold text-white">{value}</div>
        <div className="text-xs text-zinc-400">{label}</div>
      </div>
    </div>
  );
}

export function InsightsPanel({ insights }: { insights: StatusInsights }) {
  return (
    <Card className="space-y-5">
      <div className="flex items-center gap-2 mb-1">
        <BarChart2 size={18} className="text-violet-400" />
        <h3 className="font-semibold text-white text-base">Status Insights</h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <StatCard icon={BarChart2} label="Total" value={insights.total} color="bg-zinc-700 text-zinc-300" />
        <StatCard icon={Send} label="Sent" value={insights.sent} color="bg-blue-500/20 text-blue-400" />
        <StatCard icon={MessageCircle} label="Replied" value={insights.replied} color="bg-amber-500/20 text-amber-400" />
        <StatCard icon={Calendar} label="Interviews" value={insights.interview} color="bg-emerald-500/20 text-emerald-400" />
        <StatCard icon={XCircle} label="Rejected" value={insights.rejected} color="bg-red-500/20 text-red-400" />
        <StatCard icon={Clock} label="No Response" value={insights.no_response} color="bg-zinc-600/40 text-zinc-400" />
        <StatCard icon={TrendingUp} label="Response Rate" value={`${insights.responseRate}%`} color="bg-violet-500/20 text-violet-400" />
        <StatCard icon={Send} label="Follow-ups Due" value={insights.pendingFollowUps} color="bg-orange-500/20 text-orange-400" />
      </div>

      {insights.highPriorityLeads.length > 0 && (
        <div>
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-2">
            🔥 High Priority Leads
          </p>
          <div className="space-y-1.5">
            {insights.highPriorityLeads.map((app) => (
              <div
                key={app.id}
                className="flex items-center justify-between bg-zinc-800/40 rounded-lg px-3 py-2 text-sm"
              >
                <span className="font-medium text-white">{app.company}</span>
                <span className="text-zinc-400">{app.role}</span>
                <span className="text-amber-400 capitalize text-xs">{app.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
