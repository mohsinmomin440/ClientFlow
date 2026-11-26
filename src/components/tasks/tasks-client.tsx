"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Edit3,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PRIORITIES } from "@/lib/validations/lead";
import { TASK_STATUSES } from "@/lib/validations/task";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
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

export interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  assignedToId: string | null;
  dueDate: string | null;
  priority: (typeof PRIORITIES)[number];
  status: (typeof TASK_STATUSES)[number];
  leadId: string | null;
  customerId: string | null;
  dealId: string | null;
  isOverdue: boolean;
  assignedTo: { id: string; fullName: string } | null;
  lead: { id: string; firstName: string; lastName: string } | null;
  customer: { id: string; company: string } | null;
  deal: { id: string; title: string } | null;
}

export function TasksClient({
  initialItems,
  employees,
  leads,
  customers,
  deals,
  currentEmployeeId,
  canDelete,
}: {
  initialItems: TaskRow[];
  employees: EmployeeOption[];
  leads: { id: string; firstName: string; lastName: string }[];
  customers: { id: string; company: string }[];
  deals: { id: string; title: string }[];
  currentEmployeeId: string | null;
  canDelete: boolean;
}) {
  const [items, setItems] = React.useState<TaskRow[]>(initialItems);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [priority, setPriority] = React.useState("");
  const [scope, setScope] = React.useState<"ALL" | "MINE" | "OVERDUE">("ALL");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TaskRow | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState<TaskRow | null>(
    null
  );
  const [form, setForm] = React.useState({
    title: "",
    description: "",
    assignedToId: currentEmployeeId || "",
    dueDate: "",
    priority: "MEDIUM" as (typeof PRIORITIES)[number],
    status: "PENDING" as (typeof TASK_STATUSES)[number],
    leadId: "",
    customerId: "",
    dealId: "",
  });

  const refresh = React.useCallback(async () => {
    const p = new URLSearchParams({ pageSize: "50" });
    if (search.trim()) p.set("search", search.trim());
    if (status) p.set("status", status);
    if (priority) p.set("priority", priority);
    if (scope === "MINE" && currentEmployeeId) {
      p.set("assignedToId", currentEmployeeId);
    }
    if (scope === "OVERDUE") {
      p.set("overdueOnly", "true");
    }

    const res = await fetch(`/api/tasks?${p.toString()}`, { cache: "no-store" });
    const json = await res.json();
    if (json.success) setItems(json.data);
  }, [search, status, priority, scope, currentEmployeeId]);

  React.useEffect(() => {
    const t = setTimeout(() => void refresh(), 180);
    return () => clearTimeout(t);
  }, [refresh]);

  function openCreate() {
    setEditing(null);
    setForm({
      title: "",
      description: "",
      assignedToId: currentEmployeeId || "",
      dueDate: "",
      priority: "MEDIUM",
      status: "PENDING",
      leadId: "",
      customerId: "",
      dealId: "",
    });
    setFormOpen(true);
  }

  function openEdit(t: TaskRow) {
    setEditing(t);
    setForm({
      title: t.title,
      description: t.description ?? "",
      assignedToId: t.assignedToId ?? "",
      dueDate: t.dueDate ? t.dueDate.slice(0, 16) : "",
      priority: t.priority,
      status: t.status,
      leadId: t.leadId ?? "",
      customerId: t.customerId ?? "",
      dealId: t.dealId ?? "",
    });
    setFormOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ...form,
      assignedToId: form.assignedToId || null,
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      leadId: form.leadId || null,
      customerId: form.customerId || null,
      dealId: form.dealId || null,
    };
    const url = editing ? `/api/tasks/${editing.id}` : "/api/tasks";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to save task");
      return;
    }
    toast.success(editing ? "Task updated" : "Task created");
    setFormOpen(false);
    void refresh();
  }

  async function quickComplete(task: TaskRow) {
    const nextStatus = task.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Update failed");
      return;
    }
    toast.success(
      nextStatus === "COMPLETED" ? "Task marked completed" : "Task reopened"
    );
    void refresh();
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    const res = await fetch(`/api/tasks/${deletingTarget.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Delete failed");
      return;
    }
    toast.success("Task deleted");
    setDeletingTarget(null);
    void refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Task Management"
        description="Coordinate personal and team deliverables linked to leads, accounts, and deals."
        actions={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" />
            New Task
          </Button>
        }
      />

      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1 clay-inset rounded-xl p-1">
          {(
            [
              ["ALL", "All Tasks"],
              ["MINE", "My Tasks"],
              ["OVERDUE", "Overdue"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setScope(val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                scope === val
                  ? "clay-nav-active text-white"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search tasks..."
          className="flex-1 min-w-[200px]"
        />

        <FilterDropdown
          value={status}
          onValueChange={setStatus}
          placeholder="Status"
          allLabel="All Statuses"
          options={TASK_STATUSES.map((s) => ({
            label: s.replace("_", " "),
            value: s,
          }))}
        />

        <FilterDropdown
          value={priority}
          onValueChange={setPriority}
          placeholder="Priority"
          allLabel="All Priorities"
          options={PRIORITIES.map((p) => ({ label: p, value: p }))}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-6 h-6" />}
          title="No tasks match your view"
          description="Create a task and link it to a lead, customer, or deal."
        />
      ) : (
        <div className="space-y-3">
          {items.map((task) => (
            <div
              key={task.id}
              className="clay-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => void quickComplete(task)}
                  aria-label={`Toggle completion for ${task.title}`}
                  className={`mt-0.5 h-6 w-6 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    task.status === "COMPLETED"
                      ? "bg-success text-white"
                      : "clay-inset text-muted hover:text-primary"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      className={`text-sm font-bold ${
                        task.status === "COMPLETED"
                          ? "line-through text-muted"
                          : "text-foreground"
                      }`}
                    >
                      {task.title}
                    </h3>
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                    {task.isOverdue && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2.5 py-0.5 text-[11px] font-bold text-danger">
                        <AlertCircle className="w-3 h-3" /> Overdue
                      </span>
                    )}
                  </div>
                  {task.description && (
                    <p className="text-xs text-muted">{task.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
                    <span>Owner: {task.assignedTo?.fullName || "Unassigned"}</span>
                    {task.dueDate && <span>Due: {formatDateTime(task.dueDate)}</span>}
                    {task.lead && (
                      <span className="text-primary font-semibold">
                        Lead: {task.lead.firstName} {task.lead.lastName}
                      </span>
                    )}
                    {task.customer && (
                      <span className="text-primary font-semibold">
                        Account: {task.customer.company}
                      </span>
                    )}
                    {task.deal && (
                      <span className="text-primary font-semibold">
                        Deal: {task.deal.title}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openEdit(task)}
                >
                  <Edit3 className="w-4 h-4" />
                </Button>
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-danger hover:text-danger"
                    onClick={() => setDeletingTarget(task)}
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
        title={editing ? "Edit Task" : "Create Task"}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <Label>Task Title *</Label>
            <Input
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Assign To</Label>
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
              <Label>Due Date &amp; Time</Label>
              <Input
                type="datetime-local"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, dueDate: e.target.value }))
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
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    status: v as (typeof TASK_STATUSES)[number],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Related Lead</Label>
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
              <Label>Related Customer</Label>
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
            <div className="space-y-1 sm:col-span-2">
              <Label>Related Deal</Label>
              <Select
                value={form.dealId || "NONE"}
                onValueChange={(v) =>
                  setForm((p) => ({ ...p, dealId: v === "NONE" ? "" : v }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  {deals.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editing ? "Save Changes" : "Create Task"}
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(o) => {
          if (!o) setDeletingTarget(null);
        }}
        title="Delete Task"
        description={`Delete task "${deletingTarget?.title}"?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
