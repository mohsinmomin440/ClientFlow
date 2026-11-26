"use client";

import * as React from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { Contact2, Edit3, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface ContactRow {
  id: string;
  customerId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  department: string | null;
  isPrimary: boolean;
  customer: { id: string; name: string; company: string };
}

export function ContactsClient({
  initialContacts,
  customers,
  canDelete,
}: {
  initialContacts: ContactRow[];
  customers: { id: string; company: string }[];
  canDelete: boolean;
}) {
  const [items, setItems] = React.useState<ContactRow[]>(initialContacts);
  const [search, setSearch] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ContactRow | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState<ContactRow | null>(
    null
  );
  const [form, setForm] = React.useState({
    customerId: customers[0]?.id ?? "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    jobTitle: "",
    department: "",
    isPrimary: false,
  });

  const refresh = React.useCallback(async () => {
    const p = new URLSearchParams();
    if (search.trim()) p.set("search", search.trim());
    if (customerId) p.set("customerId", customerId);
    const res = await fetch(`/api/contacts?${p.toString()}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (json.success) setItems(json.data);
  }, [search, customerId]);

  React.useEffect(() => {
    const t = setTimeout(() => void refresh(), 200);
    return () => clearTimeout(t);
  }, [refresh]);

  function openCreate() {
    setEditing(null);
    setForm({
      customerId: customers[0]?.id ?? "",
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      jobTitle: "",
      department: "",
      isPrimary: false,
    });
    setDialogOpen(true);
  }

  function openEdit(c: ContactRow) {
    setEditing(c);
    setForm({
      customerId: c.customerId,
      firstName: c.firstName,
      lastName: c.lastName,
      email: c.email,
      phone: c.phone ?? "",
      jobTitle: c.jobTitle ?? "",
      department: c.department ?? "",
      isPrimary: c.isPrimary,
    });
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = editing ? `/api/contacts/${editing.id}` : "/api/contacts";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to save contact");
      return;
    }
    toast.success(editing ? "Contact updated" : "Contact added");
    setDialogOpen(false);
    void refresh();
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    const res = await fetch(`/api/contacts/${deletingTarget.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Delete failed");
      return;
    }
    toast.success("Contact deleted");
    setDeletingTarget(null);
    void refresh();
  }

  const columns: ColumnDef<ContactRow>[] = [
    {
      accessorKey: "firstName",
      header: "Contact",
      cell: ({ row }) => (
        <div>
          <p className="font-bold text-foreground flex items-center gap-1.5">
            {row.original.firstName} {row.original.lastName}
            {row.original.isPrimary && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-warning/20 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-warning">
                <Star className="w-3 h-3 fill-current" /> Primary
              </span>
            )}
          </p>
          <p className="text-xs text-muted">{row.original.email}</p>
        </div>
      ),
    },
    {
      id: "company",
      header: "Customer",
      cell: ({ row }) => (
        <Link
          href={`/customers/${row.original.customerId}`}
          className="text-xs font-bold text-primary hover:underline"
        >
          {row.original.customer.company}
        </Link>
      ),
    },
    {
      accessorKey: "jobTitle",
      header: "Role & Dept",
      cell: ({ row }) => (
        <span className="text-xs text-muted">
          {[row.original.jobTitle, row.original.department]
            .filter(Boolean)
            .join(" · ") || "—"}
        </span>
      ),
    },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ row }) => (
        <span className="text-xs text-foreground">
          {row.original.phone || "—"}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openEdit(row.original)}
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
        title="Contacts"
        description="Manage stakeholder directories across every customer organization."
        actions={
          <Button onClick={openCreate} disabled={customers.length === 0}>
            <Plus className="w-4 h-4" />
            Add Contact
          </Button>
        }
      />

      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search contacts by name, email, role..."
          className="flex-1 min-w-[220px]"
        />
        <FilterDropdown
          value={customerId}
          onValueChange={setCustomerId}
          placeholder="Customer"
          allLabel="All Customers"
          options={customers.map((c) => ({ label: c.company, value: c.id }))}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Contact2 className="w-6 h-6" />}
          title="No contacts found"
          description="Link contacts to customer accounts to track decision makers."
        />
      ) : (
        <DataTable columns={columns} data={items} />
      )}

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit Contact" : "Create Contact"}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <Label>Customer Account *</Label>
            <Select
              value={form.customerId}
              onValueChange={(v) => setForm((p) => ({ ...p, customerId: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.company}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>First Name *</Label>
              <Input
                required
                value={form.firstName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, firstName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Last Name *</Label>
              <Input
                required
                value={form.lastName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, lastName: e.target.value }))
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
              <Label>Phone</Label>
              <Input
                value={form.phone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Job Title</Label>
              <Input
                value={form.jobTitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, jobTitle: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Department</Label>
              <Input
                value={form.department}
                onChange={(e) =>
                  setForm((p) => ({ ...p, department: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="primaryContactToggle"
              checked={form.isPrimary}
              onCheckedChange={(v) =>
                setForm((p) => ({ ...p, isPrimary: Boolean(v) }))
              }
            />
            <Label htmlFor="primaryContactToggle">Primary Contact</Label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editing ? "Save Changes" : "Create Contact"}
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmationDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(o) => {
          if (!o) setDeletingTarget(null);
        }}
        title="Delete Contact"
        description={`Remove ${deletingTarget?.firstName} ${deletingTarget?.lastName}?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
