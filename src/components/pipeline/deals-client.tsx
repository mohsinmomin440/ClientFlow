"use client";

import * as React from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import {
  Briefcase,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  DealFormDialog,
  DealRecord,
  StageOption,
} from "@/components/pipeline/deal-form-dialog";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export function DealsClient({
  initialItems,
  initialTotal,
  stages,
  customers,
  leads,
  employees,
  canCreate,
  canDelete,
}: {
  initialItems: DealRecord[];
  initialTotal: number;
  stages: StageOption[];
  customers: { id: string; company: string }[];
  leads: { id: string; firstName: string; lastName: string }[];
  employees: EmployeeOption[];
  canCreate: boolean;
  canDelete: boolean;
}) {
  const [items, setItems] = React.useState<DealRecord[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [page, setPage] = React.useState(1);
  const pageSize = 15;
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [stageId, setStageId] = React.useState("");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<DealRecord | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState<DealRecord | null>(
    null
  );

  const fetchDeals = React.useCallback(
    async (targetPage = page) => {
      const p = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(pageSize),
      });
      if (search.trim()) p.set("search", search.trim());
      if (status) p.set("status", status);
      if (stageId) p.set("stageId", stageId);

      const res = await fetch(`/api/deals?${p.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        setItems(json.data);
        setTotal(json.meta.total);
      }
    },
    [page, search, status, stageId]
  );

  React.useEffect(() => {
    const t = setTimeout(() => void fetchDeals(page), 200);
    return () => clearTimeout(t);
  }, [fetchDeals, page]);

  async function markOutcome(dealId: string, nextStatus: "WON" | "LOST") {
    const res = await fetch(`/api/deals/${dealId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to update deal outcome");
      return;
    }
    toast.success(`Deal marked as ${nextStatus}`);
    void fetchDeals(page);
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    const res = await fetch(`/api/deals/${deletingTarget.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Delete failed");
      return;
    }
    toast.success("Deal deleted");
    setDeletingTarget(null);
    void fetchDeals(page);
  }

  const columns: ColumnDef<DealRecord>[] = [
    {
      accessorKey: "title",
      header: "Deal",
      cell: ({ row }) => (
        <Link
          href={`/deals/${row.original.id}`}
          className="font-bold text-foreground hover:text-primary block"
        >
          {row.original.title}
          <span className="block text-xs font-normal text-muted">
            {row.original.customer?.company || "No linked account"}
          </span>
        </Link>
      ),
    },
    {
      accessorKey: "value",
      header: "Value",
      cell: ({ row }) => (
        <span className="font-extrabold text-primary">
          {formatCurrency(row.original.value)}
        </span>
      ),
    },
    {
      id: "stage",
      header: "Stage",
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: row.original.stage?.color || "#448BFA" }}
          />
          {row.original.stage?.name}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "expectedCloseDate",
      header: "Target Close",
      cell: ({ row }) => (
        <span className="text-xs text-muted">
          {formatDate(row.original.expectedCloseDate)}
        </span>
      ),
    },
    {
      id: "owner",
      header: "Owner",
      cell: ({ row }) => (
        <span className="text-xs text-muted">
          {row.original.assignedTo?.fullName || "Unassigned"}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/deals/${row.original.id}`}>
              <Eye className="w-4 h-4" />
            </Link>
          </Button>
          {row.original.status === "OPEN" && (
            <>
              <Button
                variant="ghost"
                size="icon"
                title="Mark Won"
                className="text-success hover:text-success"
                onClick={() => void markOutcome(row.original.id, "WON")}
              >
                <CheckCircle2 className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Mark Lost"
                className="text-danger hover:text-danger"
                onClick={() => void markOutcome(row.original.id, "LOST")}
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setEditing(row.original);
              setFormOpen(true);
            }}
          >
            <Edit3 className="w-4 h-4" />
          </Button>
          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="text-danger hover:text-danger"
              onClick={() => setDeletingTarget(row.original)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Deals"
        description="Manage deal values, pipeline progression, and won/lost outcomes."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/pipeline">Open Kanban Board</Link>
            </Button>
            {canCreate && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                New Deal
              </Button>
            )}
          </>
        }
      />

      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search deals or company..."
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
          options={[
            { label: "Open", value: "OPEN" },
            { label: "Won", value: "WON" },
            { label: "Lost", value: "LOST" },
          ]}
        />
        <FilterDropdown
          value={stageId}
          onValueChange={(v) => {
            setStageId(v);
            setPage(1);
          }}
          placeholder="Stage"
          allLabel="All Stages"
          options={stages.map((s) => ({ label: s.name, value: s.id }))}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="w-6 h-6" />}
          title="No deals found"
          description="Create a deal or convert a qualified lead into your pipeline."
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

      <DealFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        deal={editing}
        stages={stages}
        customers={customers}
        leads={leads}
        employees={employees}
        onSaved={() => void fetchDeals(page)}
      />

      <ConfirmationDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(o) => {
          if (!o) setDeletingTarget(null);
        }}
        title="Delete Deal"
        description={`Delete deal "${deletingTarget?.title}"?`}
        confirmLabel="Delete Deal"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
