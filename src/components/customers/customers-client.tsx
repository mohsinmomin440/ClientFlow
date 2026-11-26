"use client";

import * as React from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { Building2, Download, Edit3, Eye, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CUSTOMER_TYPES } from "@/lib/validations/customer";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadingSkeleton } from "@/components/shared/loading-skeleton";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  CustomerFormDialog,
  CustomerRecord,
} from "@/components/customers/customer-form-dialog";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils/format";

export function CustomersClient({
  initialItems,
  initialTotal,
  employees,
  canCreate,
  canDelete,
  canExport,
}: {
  initialItems: CustomerRecord[];
  initialTotal: number;
  employees: EmployeeOption[];
  canCreate: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const [items, setItems] = React.useState<CustomerRecord[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [page, setPage] = React.useState(1);
  const pageSize = 15;
  const [search, setSearch] = React.useState("");
  const [customerType, setCustomerType] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CustomerRecord | null>(null);
  const [deletingTarget, setDeletingTarget] =
    React.useState<CustomerRecord | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const fetchCustomers = React.useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(pageSize),
        });
        if (search.trim()) params.set("search", search.trim());
        if (customerType) params.set("customerType", customerType);
        const res = await fetch(`/api/customers?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.success) {
          setItems(json.data);
          setTotal(json.meta.total);
        }
      } finally {
        setLoading(false);
      }
    },
    [page, search, customerType]
  );

  React.useEffect(() => {
    const t = setTimeout(() => {
      void fetchCustomers(page);
    }, 200);
    return () => clearTimeout(t);
  }, [fetchCustomers, page]);

  async function confirmDelete() {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/customers/${deletingTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Delete failed");
        return;
      }
      toast.success("Customer deleted");
      setDeletingTarget(null);
      void fetchCustomers(page);
    } finally {
      setDeleting(false);
    }
  }

  const columns: ColumnDef<CustomerRecord>[] = [
    {
      accessorKey: "company",
      header: "Company",
      cell: ({ row }) => (
        <Link
          href={`/customers/${row.original.id}`}
          className="font-bold text-foreground hover:text-primary transition-colors block"
        >
          {row.original.company}
          <span className="block text-xs font-normal text-muted">
            {row.original.email}
          </span>
        </Link>
      ),
    },
    {
      accessorKey: "customerType",
      header: "Segment",
      cell: ({ row }) => <StatusBadge status={row.original.customerType} />,
    },
    {
      accessorKey: "industry",
      header: "Industry",
      cell: ({ row }) => (
        <span className="text-xs text-muted">{row.original.industry || "—"}</span>
      ),
    },
    {
      id: "counts",
      header: "Relationships",
      cell: ({ row }) => (
        <span className="text-xs font-semibold text-foreground">
          {row.original._count?.contacts ?? 0} contacts ·{" "}
          {row.original._count?.deals ?? 0} deals
        </span>
      ),
    },
    {
      id: "owner",
      header: "Account Owner",
      cell: ({ row }) => (
        <span className="text-xs text-muted">
          {row.original.assignedTo?.fullName || "Unassigned"}
        </span>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Since",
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
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/customers/${row.original.id}`}>
              <Eye className="w-4 h-4" />
            </Link>
          </Button>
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

  const exportUrl = React.useMemo(() => {
    const p = new URLSearchParams({ format: "csv" });
    if (search.trim()) p.set("search", search.trim());
    if (customerType) p.set("customerType", customerType);
    return `/api/customers?${p.toString()}`;
  }, [search, customerType]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Manage active customer accounts, company profiles, contacts, and revenue relationships."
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
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Customer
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
          placeholder="Search company, email, industry..."
          className="flex-1 min-w-[220px]"
        />
        <FilterDropdown
          value={customerType}
          onValueChange={(v) => {
            setCustomerType(v);
            setPage(1);
          }}
          placeholder="Segment"
          allLabel="All Segments"
          options={CUSTOMER_TYPES.map((t) => ({
            label: t.replace("_", " "),
            value: t,
          }))}
        />
      </div>

      {loading && items.length === 0 ? (
        <LoadingSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-6 h-6" />}
          title="No customers found"
          description="Convert a lead or add your first customer account."
          action={
            canCreate ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Customer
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

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editing}
        employees={employees}
        onSaved={() => void fetchCustomers(page)}
      />

      <ConfirmationDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
        title="Delete Customer"
        description={`Delete ${deletingTarget?.company} and all associated contacts?`}
        confirmLabel="Delete Customer"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
