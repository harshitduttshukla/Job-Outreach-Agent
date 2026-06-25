"use client";
import { AlertTriangle, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { FollowUpDecision } from "@/types/crm";

const icons = {
  send:        { Icon: AlertTriangle, color: "text-orange-400" },
  skip:        { Icon: CheckCircle,   color: "text-zinc-500"   },
  max_reached: { Icon: XCircle,       color: "text-red-400"    },
  rejected:    { Icon: XCircle,       color: "text-red-500"    },
};

export function FollowUpPanel({
  decisions,
  onGenerateFollowUp,
}: {
  decisions: FollowUpDecision[];
  onGenerateFollowUp: (applicationId: string) => void;
}) {
  const actionable = decisions.filter((d) => d.recommendation === "send");

  if (actionable.length === 0) {
    return (
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <RefreshCw size={16} className="text-orange-400" />
          <h3 className="font-semibold text-white text-sm">Follow-up Engine</h3>
        </div>
        <p className="text-sm text-zinc-500">
          No follow-ups due right now. Check back after {" "}
          <span className="text-zinc-400">5–7 days</span> from your sent emails.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <RefreshCw size={16} className="text-orange-400" />
        <h3 className="font-semibold text-white text-sm">
          Follow-ups Due
        </h3>
        <span className="ml-auto text-xs bg-orange-500/20 text-orange-400 border border-orange-500/30 px-2 py-0.5 rounded-full">
          {actionable.length}
        </span>
      </div>

      <div className="space-y-2">
        {decisions.map((d) => {
          const { Icon, color } = icons[d.recommendation];
          return (
            <div
              key={d.applicationId}
              className="flex items-center gap-3 bg-zinc-800/50 rounded-xl px-3 py-2.5"
            >
              <Icon size={14} className={color} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white truncate">
                    {d.company}
                  </span>
                  <span className="text-xs text-zinc-400 truncate">
                    {d.role}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">{d.reason}</p>
              </div>
              {d.recommendation === "send" && (
                <button
                  onClick={() => onGenerateFollowUp(d.applicationId)}
                  className="shrink-0 px-2.5 py-1 bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 text-xs font-medium rounded-lg transition-colors border border-orange-500/30"
                >
                  Generate
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
