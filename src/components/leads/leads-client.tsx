"use client";

import * as React from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import {
  Download,
  Edit3,
  Eye,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { LEAD_SOURCES, LEAD_STATUSES, PRIORITIES } from "@/lib/validations/lead";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badge";
import {
  EmployeeOption,
  LeadFormDialog,
  LeadRecord,
} from "@/components/leads/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export function LeadsClient({
  initialItems,
  initialTotal,
  employees,
  canCreate,
  canDelete,
  canAssign,
  canExport,
}: {
  initialItems: LeadRecord[];
  initialTotal: number;
  employees: EmployeeOption[];
  canCreate: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canExport: boolean;
}) {
  const [items, setItems] = React.useState<LeadRecord[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [page, setPage] = React.useState(1);
  const pageSize = 15;

  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [source, setSource] = React.useState("");
  const [priority, setPriority] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = React.useState("");
  const [bulkAssignee, setBulkAssignee] = React.useState("");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingLead, setEditingLead] = React.useState<LeadRecord | null>(null);
  const [deletingLead, setDeletingLead] = React.useState<LeadRecord | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const fetchLeads = React.useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(pageSize),
        });
        if (search.trim()) params.set("search", search.trim());
        if (status) params.set("status", status);
        if (source) params.set("source", source);
        if (priority) params.set("priority", priority);

        const res = await fetch(`/api/leads?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.success) {
          setItems(json.data);
          setTotal(json.meta.total);
          setSelectedIds(new Set());
        }
      } finally {
        setLoading(false);
      }
    },
    [page, search, status, source, priority]
  );

  React.useEffect(() => {
    const t = setTimeout(() => {
      void fetchLeads(page);
    }, 200);
    return () => clearTimeout(t);
  }, [fetchLeads, page]);

  function toggleRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === items.length && items.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  }

  async function applyBulkUpdate() {
    if (selectedIds.size === 0 || (!bulkStatus && !bulkAssignee)) return;
    const payload: Record<string, unknown> = {
      leadIds: Array.from(selectedIds),
    };
    if (bulkStatus) payload.status = bulkStatus;
    if (bulkAssignee) {
      payload.assignedToId = bulkAssignee === "UNASSIGNED" ? null : bulkAssignee;
    }

    const res = await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Bulk update failed");
      return;
    }
    toast.success(`Updated ${json.data.updatedCount} leads`);
    setBulkStatus("");
    setBulkAssignee("");
    void fetchLeads(page);
  }

  async function confirmDelete() {
    if (!deletingLead) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/leads/${deletingLead.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Delete failed");
        return;
      }
      toast.success("Lead deleted");
      setDeletingLead(null);
      void fetchLeads(page);
    } finally {
      setDeleting(false);
    }
  }

  const columns: ColumnDef<LeadRecord>[] = [
    {
      id: "select",
      enableSorting: false,
      header: () => (
        <Checkbox
          checked={items.length > 0 && selectedIds.size === items.length}
          onCheckedChange={toggleAll}
          aria-label="Select all leads"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={selectedIds.has(row.original.id)}
          onCheckedChange={() => toggleRow(row.original.id)}
          aria-label={`Select ${row.original.firstName}`}
        />
      ),
    },
    {
      accessorKey: "firstName",
      header: "Lead",
      cell: ({ row }) => (
        <Link
          href={`/leads/${row.original.id}`}
          className="font-bold text-foreground hover:text-primary transition-colors block"
        >
          {row.original.firstName} {row.original.lastName}
          <span className="block text-xs font-normal text-muted">
            {row.original.email}
          </span>
        </Link>
      ),
    },
    {
      accessorKey: "company",
      header: "Company",
      cell: ({ row }) => (
        <div>
          <span className="font-medium text-foreground">
            {row.original.company || "—"}
          </span>
          {row.original.jobTitle && (
            <span className="block text-xs text-muted">
              {row.original.jobTitle}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "priority",
      header: "Priority",
      cell: ({ row }) => <PriorityBadge priority={row.original.priority} />,
    },
    {
      accessorKey: "estimatedValue",
      header: "Value",
      cell: ({ row }) => (
        <span className="font-bold text-foreground">
          {formatCurrency(row.original.estimatedValue)}
        </span>
      ),
    },
    {
      id: "assignedTo",
      header: "Owner",
      cell: ({ row }) => (
        <span className="text-xs font-medium text-muted">
          {row.original.assignedTo?.fullName || "Unassigned"}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => (
        <span className="text-xs text-muted">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild title="View profile">
            <Link href={`/leads/${row.original.id}`}>
              <Eye className="w-4 h-4" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Edit lead"
            onClick={() => {
              setEditingLead(row.original);
              setFormOpen(true);
            }}
          >
            <Edit3 className="w-4 h-4" />
          </Button>
          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              title="Delete lead"
              className="text-danger hover:text-danger"
              onClick={() => setDeletingLead(row.original)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const exportUrl = React.useMemo(() => {
    const p = new URLSearchParams({ format: "csv" });
    if (search.trim()) p.set("search", search.trim());
    if (status) p.set("status", status);
    if (source) p.set("source", source);
    if (priority) p.set("priority", priority);
    return `/api/leads?${p.toString()}`;
  }, [search, status, source, priority]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads"
        description="Track inbound & outbound prospects, assign owners, and convert qualified leads."
        actions={
          <>
            {canExport && (
              <Button variant="outline" asChild>
                <a href={exportUrl}>
                  <Download className="w-4 h-4" />
                  Export CSV
                </a>
              </Button>
            )}
            {canCreate && (
              <Button
                onClick={() => {
                  setEditingLead(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Lead
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name, email, company..."
          className="flex-1 min-w-[220px]"
        />
        <FilterDropdown
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          placeholder="Status"
          allLabel="All Statuses"
          options={LEAD_STATUSES.map((s) => ({ label: s, value: s }))}
        />
        <FilterDropdown
          value={source}
          onValueChange={(v) => {
            setSource(v);
            setPage(1);
          }}
          placeholder="Source"
          allLabel="All Sources"
          options={LEAD_SOURCES.map((s) => ({
            label: s.replace(/_/g, " "),
            value: s,
          }))}
        />
        <FilterDropdown
          value={priority}
          onValueChange={(v) => {
            setPriority(v);
            setPage(1);
          }}
          placeholder="Priority"
          allLabel="All Priorities"
          options={PRIORITIES.map((p) => ({ label: p, value: p }))}
        />
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="clay-card-sm p-3 flex flex-wrap items-center justify-between gap-3 bg-primary/10">
          <span className="text-xs font-bold text-primary">
            {selectedIds.size} lead{selectedIds.size > 1 ? "s" : ""} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={bulkStatus} onValueChange={setBulkStatus}>
              <SelectTrigger className="w-[160px] h-9">
                <SelectValue placeholder="Bulk status..." />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canAssign && (
              <Select value={bulkAssignee} onValueChange={setBulkAssignee}>
                <SelectTrigger className="w-[175px] h-9">
                  <SelectValue placeholder="Assign owner..." />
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
            )}

            <Button size="sm" onClick={() => void applyBulkUpdate()}>
              Apply Bulk Update
            </Button>
          </div>
        </div>
      )}

      {loading && items.length === 0 ? (
        <LoadingSkeleton rows={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<UserPlus className="w-6 h-6" />}
          title="No leads match your filters"
          description="Create a new lead or clear active filters to view prospects."
          action={
            canCreate ? (
              <Button
                onClick={() => {
                  setEditingLead(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add First Lead
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable columns={columns} data={items} />
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={Math.ceil(total / pageSize)}
            onPageChange={setPage}
          />
        </>
      )}

      <LeadFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        lead={editingLead}
        employees={employees}
        onSaved={() => void fetchLeads(page)}
      />

      <ConfirmationDialog
        open={Boolean(deletingLead)}
        onOpenChange={(open) => {
          if (!open) setDeletingLead(null);
        }}
        title="Delete Lead"
        description={`Are you sure you want to delete ${deletingLead?.firstName} ${deletingLead?.lastName}? This cannot be undone.`}
        confirmLabel="Delete Lead"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
