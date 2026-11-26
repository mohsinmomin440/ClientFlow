"use client";

import * as React from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Edit3, Plus, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { EMPLOYMENT_STATUSES, ORG_ROLES } from "@/lib/validations/employee";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency, formatDate, getInitials } from "@/lib/utils/format";

export interface EmployeeRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  jobTitle: string;
  department: string;
  managerId: string | null;
  joiningDate: string;
  status: (typeof EMPLOYMENT_STATUSES)[number];
  roleName: (typeof ORG_ROLES)[number];
  wonRevenue: number;
  wonDealsCount: number;
  teams: { id: string; name: string }[];
  _count: { assignedLeads: number; assignedTasks: number; assignedDeals: number };
}

export function EmployeesClient({
  initialItems,
  teams,
  canCreate,
  canEdit,
  canDelete,
}: {
  initialItems: EmployeeRow[];
  teams: { id: string; name: string }[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [items, setItems] = React.useState<EmployeeRow[]>(initialItems);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<EmployeeRow | null>(null);
  const [deactivating, setDeactivating] = React.useState<EmployeeRow | null>(
    null
  );

  const [form, setForm] = React.useState({
    fullName: "",
    email: "",
    phone: "",
    jobTitle: "",
    department: "Sales",
    managerId: "",
    teamId: "",
    roleName: "EMPLOYEE" as (typeof ORG_ROLES)[number],
    status: "ACTIVE" as (typeof EMPLOYMENT_STATUSES)[number],
  });

  const refresh = React.useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set("search", search.trim());
    if (status) p.set("status", status);
    const res = await fetch(`/api/employees?${p.toString()}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (json.success) setItems(json.data);
  }, [search, status]);

  React.useEffect(() => {
    const t = setTimeout(() => void refresh(), 180);
    return () => clearTimeout(t);
  }, [refresh]);

  function openCreate() {
    setEditing(null);
    setForm({
      fullName: "",
      email: "",
      phone: "",
      jobTitle: "",
      department: "Sales",
      managerId: "",
      teamId: "",
      roleName: "EMPLOYEE",
      status: "ACTIVE",
    });
    setFormOpen(true);
  }

  function openEdit(emp: EmployeeRow) {
    setEditing(emp);
    setForm({
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone ?? "",
      jobTitle: emp.jobTitle,
      department: emp.department,
      managerId: emp.managerId ?? "",
      teamId: emp.teams[0]?.id ?? "",
      roleName: emp.roleName,
      status: emp.status,
    });
    setFormOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = editing ? `/api/employees/${editing.id}` : "/api/employees";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        managerId: form.managerId || null,
        teamId: form.teamId || null,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to save employee");
      return;
    }
    toast.success(editing ? "Employee updated" : "Employee added");
    setFormOpen(false);
    void refresh();
  }

  async function confirmDeactivate() {
    if (!deactivating) return;
    const res = await fetch(`/api/employees/${deactivating.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Deactivation failed");
      return;
    }
    toast.success(`${deactivating.fullName} deactivated`);
    setDeactivating(null);
    void refresh();
  }

  const columns: ColumnDef<EmployeeRow>[] = [
    {
      accessorKey: "fullName",
      header: "Employee",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            {row.original.avatarUrl ? (
              <AvatarImage src={row.original.avatarUrl} alt={row.original.fullName} />
            ) : null}
            <AvatarFallback>{getInitials(row.original.fullName)}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-bold text-foreground">{row.original.fullName}</p>
            <p className="text-xs text-muted">{row.original.email}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "jobTitle",
      header: "Role & Dept",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-semibold text-foreground">
            {row.original.jobTitle}
          </p>
          <p className="text-[11px] text-muted">
            {row.original.department} · {row.original.roleName}
          </p>
        </div>
      ),
    },
    {
      id: "performance",
      header: "Performance",
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-extrabold text-primary">
            {formatCurrency(row.original.wonRevenue)}
          </p>
          <p className="text-[11px] text-muted">
            {row.original._count.assignedLeads} leads ·{" "}
            {row.original.wonDealsCount} won
          </p>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "joiningDate",
      header: "Joined",
      cell: ({ row }) => (
        <span className="text-xs text-muted">
          {formatDate(row.original.joiningDate)}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          {canEdit && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => openEdit(row.original)}
            >
              <Edit3 className="w-4 h-4" />
            </Button>
          )}
          {canDelete && row.original.status !== "INACTIVE" && (
            <Button
              variant="ghost"
              size="icon"
              className="text-danger hover:text-danger"
              title="Deactivate employee"
              onClick={() => setDeactivating(row.original)}
            >
              <UserX className="w-4 h-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employees"
        description="Manage staff directory, org roles, reporting managers, and revenue performance."
        actions={
          canCreate ? (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Employee
            </Button>
          ) : undefined
        }
      />

      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, email, department..."
          className="flex-1 min-w-[220px]"
        />
        <FilterDropdown
          value={status}
          onValueChange={setStatus}
          placeholder="Status"
          allLabel="All Statuses"
          options={EMPLOYMENT_STATUSES.map((s) => ({
            label: s.replace("_", " "),
            value: s,
          }))}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-6 h-6" />}
          title="No employees found"
          description="Add employees to assign leads, deals, and follow-ups."
        />
      ) : (
        <DataTable columns={columns} data={items} />
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit Employee" : "Add Employee"}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Full Name *</Label>
              <Input
                required
                value={form.fullName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fullName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input
                required
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Job Title *</Label>
              <Input
                required
                value={form.jobTitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, jobTitle: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Department *</Label>
              <Input
                required
                value={form.department}
                onChange={(e) =>
                  setForm((p) => ({ ...p, department: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input
                value={form.phone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Organization Role</Label>
              <Select
                value={form.roleName}
                onValueChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    roleName: v as (typeof ORG_ROLES)[number],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORG_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Reporting Manager</Label>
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
                  <SelectItem value="NONE">None</SelectItem>
                  {items
                    .filter((i) => i.id !== editing?.id)
                    .map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.fullName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Employment Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    status: v as (typeof EMPLOYMENT_STATUSES)[number],
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {!editing && teams.length > 0 && (
              <div className="space-y-1 sm:col-span-2">
                <Label>Assign to Team</Label>
                <Select
                  value={form.teamId || "NONE"}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, teamId: v === "NONE" ? "" : v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">None</SelectItem>
                    {teams.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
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
              {editing ? "Save Changes" : "Add Employee"}
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deactivating)}
        onOpenChange={(o) => {
          if (!o) setDeactivating(null);
        }}
        title="Deactivate Employee"
        description={`Deactivate ${deactivating?.fullName}? They will lose workspace access.`}
        confirmLabel="Deactivate"
        onConfirm={confirmDeactivate}
      />
    </div>
  );
}
