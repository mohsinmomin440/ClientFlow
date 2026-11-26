"use client";

import * as React from "react";
import { Edit3, Plus, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { AvatarGroup } from "@/components/shared/avatar-group";
import { FormDialog } from "@/components/shared/form-dialog";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCompactCurrency } from "@/lib/utils/format";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";

interface TeamRow {
  id: string;
  name: string;
  description: string | null;
  manager: { id: string; fullName: string } | null;
  leadsCount: number;
  memberCount: number;
  revenue: number;
  taskCompletionRate: number;
  members: {
    id: string;
    role: string;
    employee: { id: string; fullName: string; avatarUrl: string | null; jobTitle: string };
  }[];
}

export function TeamsClient({
  initialTeams,
  employees,
  canManage,
  canDelete,
}: {
  initialTeams: TeamRow[];
  employees: EmployeeOption[];
  canManage: boolean;
  canDelete: boolean;
}) {
  const [teams, setTeams] = React.useState<TeamRow[]>(initialTeams);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TeamRow | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState<TeamRow | null>(
    null
  );
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    managerId: "",
    memberIds: [] as string[],
  });

  async function refresh() {
    const res = await fetch("/api/teams", { cache: "no-store" });
    const json = await res.json();
    if (json.success) setTeams(json.data);
  }

  function openCreate() {
    setEditing(null);
    setForm({ name: "", description: "", managerId: "", memberIds: [] });
    setFormOpen(true);
  }

  function openEdit(t: TeamRow) {
    setEditing(t);
    setForm({
      name: t.name,
      description: t.description ?? "",
      managerId: t.manager?.id ?? "",
      memberIds: t.members.map((m) => m.employee.id),
    });
    setFormOpen(true);
  }

  function toggleMember(empId: string) {
    setForm((prev) => ({
      ...prev,
      memberIds: prev.memberIds.includes(empId)
        ? prev.memberIds.filter((id) => id !== empId)
        : [...prev.memberIds, empId],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = editing ? `/api/teams/${editing.id}` : "/api/teams";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        managerId: form.managerId || null,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to save team");
      return;
    }
    toast.success(editing ? "Team updated" : "Team created");
    setFormOpen(false);
    void refresh();
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    const res = await fetch(`/api/teams/${deletingTarget.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Delete failed");
      return;
    }
    toast.success("Team deleted");
    setDeletingTarget(null);
    void refresh();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teams"
        description="Organize sales and customer success pods with managers, revenue tracking, and lead quotas."
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Create Team
            </Button>
          ) : undefined
        }
      />

      {teams.length === 0 ? (
        <EmptyState
          icon={<UsersRound className="w-6 h-6" />}
          title="No teams created yet"
          description="Group employees into focused teams with dedicated managers."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {teams.map((team) => (
            <div key={team.id} className="clay-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-foreground">
                    {team.name}
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    {team.description || "Sales & Growth Team"}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(team)}
                    >
                      <Edit3 className="w-4 h-4" />
                    </Button>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-danger hover:text-danger"
                        onClick={() => setDeletingTarget(team)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="clay-inset rounded-xl p-2.5">
                  <p className="text-[10px] font-semibold text-muted">Revenue</p>
                  <p className="text-sm font-extrabold text-primary">
                    {formatCompactCurrency(team.revenue)}
                  </p>
                </div>
                <div className="clay-inset rounded-xl p-2.5">
                  <p className="text-[10px] font-semibold text-muted">Leads</p>
                  <p className="text-sm font-extrabold text-foreground">
                    {team.leadsCount}
                  </p>
                </div>
                <div className="clay-inset rounded-xl p-2.5">
                  <p className="text-[10px] font-semibold text-muted">
                    Tasks Done
                  </p>
                  <p className="text-sm font-extrabold text-success">
                    {team.taskCompletionRate}%
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-primary/10">
                <div>
                  <p className="text-[10px] font-semibold text-muted">Manager</p>
                  <p className="text-xs font-bold text-foreground">
                    {team.manager?.fullName || "Unassigned"}
                  </p>
                </div>
                <AvatarGroup
                  members={team.members.map((m) => ({
                    id: m.employee.id,
                    name: m.employee.fullName,
                    image: m.employee.avatarUrl,
                  }))}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit Team" : "Create Team"}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <Label>Team Name *</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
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
          <div className="space-y-1">
            <Label>Team Manager</Label>
            <Select
              value={form.managerId || "NONE"}
              onValueChange={(v) =>
                setForm((p) => ({ ...p, managerId: v === "NONE" ? "" : v }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">Unassigned</SelectItem>
                {employees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Team Members</Label>
            <div className="clay-inset rounded-xl p-3 max-h-44 overflow-y-auto space-y-2">
              {employees.map((emp) => (
                <label
                  key={emp.id}
                  className="flex items-center gap-2.5 text-xs font-medium cursor-pointer"
                >
                  <Checkbox
                    checked={form.memberIds.includes(emp.id)}
                    onCheckedChange={() => toggleMember(emp.id)}
                  />
                  <span>{emp.fullName}</span>
                </label>
              ))}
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
              {editing ? "Save Team" : "Create Team"}
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(o) => {
          if (!o) setDeletingTarget(null);
        }}
        title="Delete Team"
        description={`Delete team "${deletingTarget?.name}"? Employees remain active.`}
        confirmLabel="Delete Team"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
