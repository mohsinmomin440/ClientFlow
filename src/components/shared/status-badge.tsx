import { Badge } from "@/components/ui/badge";

const STATUS_STYLE_MAP: Record<
  string,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" | "muted" }
> = {
  NEW: { label: "New", variant: "secondary" },
  CONTACTED: { label: "Contacted", variant: "default" },
  QUALIFIED: { label: "Qualified", variant: "success" },
  PROPOSAL: { label: "Proposal", variant: "warning" },
  NEGOTIATION: { label: "Negotiation", variant: "warning" },
  CONVERTED: { label: "Converted", variant: "success" },
  LOST: { label: "Lost", variant: "danger" },
  OPEN: { label: "Open", variant: "secondary" },
  WON: { label: "Won", variant: "success" },
  PENDING: { label: "Pending", variant: "warning" },
  IN_PROGRESS: { label: "In Progress", variant: "secondary" },
  COMPLETED: { label: "Completed", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "muted" },
  SCHEDULED: { label: "Scheduled", variant: "secondary" },
  RESCHEDULED: { label: "Rescheduled", variant: "warning" },
  ACTIVE: { label: "Active", variant: "success" },
  ON_LEAVE: { label: "On Leave", variant: "warning" },
  INACTIVE: { label: "Inactive", variant: "danger" },
  TRIAL: { label: "Trial", variant: "warning" },
  SUSPENDED: { label: "Suspended", variant: "danger" },
  ENTERPRISE: { label: "Enterprise", variant: "default" },
  MID_MARKET: { label: "Mid-Market", variant: "secondary" },
  SMB: { label: "SMB", variant: "success" },
  STARTUP: { label: "Startup", variant: "warning" },
  INDIVIDUAL: { label: "Individual", variant: "muted" },
  OVERDUE: { label: "Overdue", variant: "danger" },
  DUE: { label: "Due Today", variant: "warning" },
  UPCOMING: { label: "Upcoming", variant: "secondary" },
};

export function StatusBadge({ status }: { status: string }) {
  const mapped = STATUS_STYLE_MAP[status] ?? {
    label: status.replace(/_/g, " "),
    variant: "muted" as const,
  };
  return <Badge variant={mapped.variant}>{mapped.label}</Badge>;
}

const PRIORITY_STYLE_MAP: Record<
  string,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" | "muted" }
> = {
  LOW: { label: "Low", variant: "muted" },
  MEDIUM: { label: "Medium", variant: "secondary" },
  HIGH: { label: "High", variant: "warning" },
  URGENT: { label: "Urgent", variant: "danger" },
};

export function PriorityBadge({ priority }: { priority: string }) {
  const mapped = PRIORITY_STYLE_MAP[priority] ?? {
    label: priority,
    variant: "muted" as const,
  };
  return <Badge variant={mapped.variant}>{mapped.label}</Badge>;
}
