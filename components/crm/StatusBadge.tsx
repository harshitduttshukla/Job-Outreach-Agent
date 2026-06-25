"use client";
import { Badge } from "@/components/ui/badge";
import type { ApplicationStatus } from "@/types/crm";

const config: Record<
  ApplicationStatus,
  { label: string; variant: "default" | "success" | "warning" | "danger" | "info" | "neutral" | "purple" }
> = {
  draft:       { label: "Draft",       variant: "neutral"  },
  sent:        { label: "Sent",        variant: "info"     },
  replied:     { label: "Replied",     variant: "warning"  },
  interview:   { label: "Interview",   variant: "success"  },
  rejected:    { label: "Rejected",    variant: "danger"   },
  no_response: { label: "No Response", variant: "neutral"  },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { label, variant } = config[status] ?? config.draft;
  return <Badge variant={variant}>{label}</Badge>;
}
