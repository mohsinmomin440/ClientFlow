"use client";

import * as React from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PRIORITIES } from "@/lib/validations/lead";
import { FOLLOW_UP_TYPES } from "@/lib/validations/follow-up";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/utils/format";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";

interface FollowUpRow {
  id: string;
  title: string;
  type: (typeof FOLLOW_UP_TYPES)[number];
  status: "SCHEDULED" | "COMPLETED" | "RESCHEDULED" | "CANCELLED";
  priority: (typeof PRIORITIES)[number];
  scheduledAt: string;
  notes: string | null;
  reminderCategory: "OVERDUE" | "DUE" | "UPCOMING" | "COMPLETED" | "CANCELLED";
  assignedTo: { id: string; fullName: string } | null;
  lead: { id: string; firstName: string; lastName: string } | null;
  customer: { id: string; name: string; company: string } | null;
}

function TypeIcon({ type }: { type: FollowUpRow["type"] }) {
  switch (type) {
    case "PHONE_CALL":
      return <Phone className="w-4 h-4" />;
    case "EMAIL":
      return <Mail className="w-4 h-4" />;
    case "MEETING":
    case "DEMO":
      return <Video className="w-4 h-4" />;
    case "WHATSAPP":
      return <MessageSquare className="w-4 h-4" />;
    default:
      return <CalendarClock className="w-4 h-4" />;
  }
}

export function FollowUpsClient({
  initialItems,
  employees,
  leads,
  customers,
  currentEmployeeId,
  canDelete,
}: {
  initialItems: FollowUpRow[];
  employees: EmployeeOption[];
  leads: { id: string; firstName: string; lastName: string }[];
  customers: { id: string; company: string }[];
  currentEmployeeId: string | null;
  canDelete: boolean;
}) {
  const [items, setItems] = React.useState<FollowUpRow[]>(initialItems);
  const [category, setCategory] = React.useState<
    "ALL" | "UPCOMING" | "DUE" | "OVERDUE" | "COMPLETED"
  >("ALL");
  const [search, setSearch] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [rescheduleTarget, setRescheduleTarget] =
    React.useState<FollowUpRow | null>(null);
  const [rescheduleTime, setRescheduleTime] = React.useState("");

  const [form, setForm] = React.useState({
    title: "",
    type: "PHONE_CALL" as (typeof FOLLOW_UP_TYPES)[number],
    priority: "MEDIUM" as (typeof PRIORITIES)[number],
    scheduledAt: "",
    notes: "",
    leadId: "",
    customerId: "",
    assignedToId: currentEmployeeId || "",
  });

  const refresh = React.useCallback(async () => {
    const p = new URLSearchParams({ category });
    if (search.trim()) p.set("search", search.trim());
    const res = await fetch(`/api/follow-ups?${p.toString()}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (json.success) setItems(json.data);
  }, [category, search]);

  React.useEffect(() => {
    const t = setTimeout(() => void refresh(), 180);
    return () => clearTimeout(t);
  }, [refresh]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/follow-ups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        status: "SCHEDULED",
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        leadId: form.leadId || null,
        customerId: form.customerId || null,
        assignedToId: form.assignedToId || null,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to schedule follow-up");
      return;
    }
    toast.success("Follow-up scheduled");
    setFormOpen(false);
    setForm({
      title: "",
      type: "PHONE_CALL",
      priority: "MEDIUM",
      scheduledAt: "",
      notes: "",
      leadId: "",
      customerId: "",
      assignedToId: currentEmployeeId || "",
    });
    void refresh();
  }

  async function updateStatus(
    id: string,
    status: "COMPLETED" | "CANCELLED"
  ) {
    const res = await fetch(`/api/follow-ups/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to update follow-up");
      return;
    }
    toast.success(
      status === "COMPLETED" ? "Follow-up completed" : "Follow-up cancelled"
    );
    void refresh();
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleTime) return;
    const res = await fetch(`/api/follow-ups/${rescheduleTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "RESCHEDULED",
        scheduledAt: new Date(rescheduleTime).toISOString(),
      }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Reschedule failed");
      return;
    }
    toast.success("Follow-up rescheduled");
    setRescheduleTarget(null);
    void refresh();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/follow-ups/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Delete failed");
      return;
    }
    toast.success("Follow-up removed");
    void refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Follow-ups & Reminders"
        description="Schedule calls, demos, meetings, and WhatsApp touchpoints with automated reminders."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="w-4 h-4" />
            Schedule Follow-up
          </Button>
        }
      />

      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 clay-inset rounded-xl p-1">
          {(["ALL", "DUE", "OVERDUE", "UPCOMING", "COMPLETED"] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  category === cat
                    ? "clay-nav-active text-white"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {cat === "ALL"
                  ? "All"
                  : cat === "DUE"
                    ? "Due Today"
                    : cat.charAt(0) + cat.slice(1).toLowerCase()}
              </button>
            )
          )}
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search follow-ups..."
          className="flex-1 min-w-[200px]"
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="No follow-ups in this category"
          description="Schedule a call, meeting, or demo to stay on top of every opportunity."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="clay-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl clay-icon-blue text-white flex items-center justify-center shrink-0">
                  <TypeIcon type={item.type} />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-foreground">
                      {item.title}
                    </h3>
                    <StatusBadge status={item.reminderCategory} />
                    <PriorityBadge priority={item.priority} />
                  </div>
                  {item.notes && (
                    <p className="text-xs text-muted">{item.notes}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
                    <span className="font-semibold text-foreground">
                      {formatDateTime(item.scheduledAt)}
                    </span>
                    <span>Type: {item.type.replace("_", " ")}</span>
                    <span>
                      Owner: {item.assignedTo?.fullName || "Unassigned"}
                    </span>
                    {item.lead && (
                      <span className="text-primary font-semibold">
                        Lead: {item.lead.firstName} {item.lead.lastName}
                      </span>
                    )}
                    {item.customer && (
                      <span className="text-primary font-semibold">
                        Customer: {item.customer.company}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {item.status !== "COMPLETED" && item.status !== "CANCELLED" && (
                  <>
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => void updateStatus(item.id, "COMPLETED")}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complete
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRescheduleTarget(item);
                        setRescheduleTime(item.scheduledAt.slice(0, 16));
                      }}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Reschedule
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void updateStatus(item.id, "CANCELLED")}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel
                    </Button>
                  </>
                )}
                {canDelete && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-danger hover:text-danger"
                    onClick={() => void handleDelete(item.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title="Schedule Follow-up"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="space-y-1">
            <Label>Follow-up Title *</Label>
            <Input
              required
              placeholder="Review proposal terms with prospect"
              value={form.title}
              onChange={(e) =>
                setForm((p) => ({ ...p, title: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Channel Type</Label>
              <Select
                value={form.type}
                onValueChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    type: v as (typeof FOLLOW_UP_TYPES)[number],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FOLLOW_UP_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Scheduled Date &amp; Time *</Label>
              <Input
                required
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) =>
                  setForm((p) => ({ ...p, scheduledAt: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Priority</Label>
              <Select
                value={form.priority}
                onValueChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    priority: v as (typeof PRIORITIES)[number],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((pr) => (
                    <SelectItem key={pr} value={pr}>
                      {pr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Assigned To</Label>
              <Select
                value={form.assignedToId || "UNASSIGNED"}
                onValueChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    assignedToId: v === "UNASSIGNED" ? "" : v,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Link Lead</Label>
              <Select
                value={form.leadId || "NONE"}
                onValueChange={(v) =>
                  setForm((p) => ({ ...p, leadId: v === "NONE" ? "" : v }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  {leads.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.firstName} {l.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Link Customer</Label>
              <Select
                value={form.customerId || "NONE"}
                onValueChange={(v) =>
                  setForm((p) => ({ ...p, customerId: v === "NONE" ? "" : v }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.company}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Schedule</Button>
          </div>
        </form>
      </FormDialog>

      <FormDialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(o) => {
          if (!o) setRescheduleTarget(null);
        }}
        title="Reschedule Follow-up"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <div className="space-y-1">
            <Label>New Date &amp; Time</Label>
            <Input
              required
              type="datetime-local"
              value={rescheduleTime}
              onChange={(e) => setRescheduleTime(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRescheduleTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Schedule</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
