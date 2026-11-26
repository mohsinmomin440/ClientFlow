"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Briefcase,
  Contact2,
  Edit3,
  Globe,
  Mail,
  MapPin,
  MessageSquarePlus,
  Phone,
  Plus,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardCard } from "@/components/shared/dashboard-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { FormDialog } from "@/components/shared/form-dialog";
import {
  CustomerFormDialog,
  CustomerRecord,
} from "@/components/customers/customer-form-dialog";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

interface ContactItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  department: string | null;
  isPrimary: boolean;
}

interface CustomerDetail extends CustomerRecord {
  contacts: ContactItem[];
  customerNotes: {
    id: string;
    content: string;
    createdAt: string;
    author: { fullName: string } | null;
  }[];
  deals: {
    id: string;
    title: string;
    value: number;
    status: string;
    stage: { name: string; color: string };
  }[];
  tasks: {
    id: string;
    title: string;
    status: string;
    priority: string;
  }[];
}

export function CustomerDetailClient({
  initialCustomer,
  employees,
}: {
  initialCustomer: CustomerDetail;
  employees: EmployeeOption[];
}) {
  const [customer, setCustomer] =
    React.useState<CustomerDetail>(initialCustomer);
  const [editOpen, setEditOpen] = React.useState(false);
  const [contactOpen, setContactOpen] = React.useState(false);
  const [noteText, setNoteText] = React.useState("");
  const [savingNote, setSavingNote] = React.useState(false);

  const [contactForm, setContactForm] = React.useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    jobTitle: "",
    department: "",
    isPrimary: false,
  });

  async function refresh() {
    const res = await fetch(`/api/customers/${customer.id}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (json.success) setCustomer(json.data);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/customers/${customer.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: noteText.trim() }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to add note");
        return;
      }
      setNoteText("");
      toast.success("Customer note added");
      void refresh();
    } finally {
      setSavingNote(false);
    }
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...contactForm, customerId: customer.id }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to create contact");
      return;
    }
    toast.success("Contact linked to customer");
    setContactOpen(false);
    setContactForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      jobTitle: "",
      department: "",
      isPrimary: false,
    });
    void refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/customers" aria-label="Back to customers">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-foreground">
                {customer.company}
              </h1>
              <StatusBadge status={customer.customerType} />
            </div>
            <p className="text-xs text-muted mt-0.5">
              {customer.industry || "Account"} · Owner:{" "}
              {customer.assignedTo?.fullName || "Unassigned"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setContactOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Contact
          </Button>
          <Button onClick={() => setEditOpen(true)}>
            <Edit3 className="w-4 h-4" />
            Edit Account
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <DashboardCard title="Account Overview">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" /> Email
              </dt>
              <dd className="font-semibold text-foreground">{customer.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" /> Phone
              </dt>
              <dd className="font-semibold text-foreground">
                {customer.phone || "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" /> Website
              </dt>
              <dd className="font-semibold text-primary truncate">
                {customer.website || "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Location
              </dt>
              <dd className="font-semibold text-foreground">
                {[customer.city, customer.state, customer.country]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </dd>
            </div>
          </dl>
          {customer.notes && (
            <div className="mt-4 pt-3 border-t text-xs text-muted">
              {customer.notes}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title={`Contacts (${customer.contacts.length})`}
          icon={<Contact2 className="w-4 h-4" />}
        >
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {customer.contacts.length === 0 ? (
              <p className="text-xs text-muted">No contacts linked yet.</p>
            ) : (
              customer.contacts.map((c) => (
                <div
                  key={c.id}
                  className="clay-inset rounded-xl p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      {c.firstName} {c.lastName}
                      {c.isPrimary && (
                        <Star className="w-3.5 h-3.5 text-warning fill-warning" />
                      )}
                    </p>
                    <p className="text-[11px] text-muted">
                      {c.jobTitle || "Contact"}
                      {c.department ? ` · ${c.department}` : ""}
                    </p>
                    <p className="text-[11px] text-primary mt-0.5">{c.email}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </DashboardCard>

        <DashboardCard
          title={`Deals (${customer.deals.length})`}
          icon={<Briefcase className="w-4 h-4" />}
        >
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {customer.deals.length === 0 ? (
              <p className="text-xs text-muted">No active or closed deals.</p>
            ) : (
              customer.deals.map((d) => (
                <Link
                  key={d.id}
                  href={`/deals/${d.id}`}
                  className="block clay-inset rounded-xl p-3 hover:ring-2 hover:ring-primary/25 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground truncate">
                      {d.title}
                    </span>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-xs font-extrabold text-primary mt-1">
                    {formatCurrency(d.value)} · {d.stage.name}
                  </p>
                </Link>
              ))
            )}
          </div>
        </DashboardCard>
      </div>

      <DashboardCard title="Account Notes">
        <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2.5 mb-4">
          <Textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Record an account check-in, renewal note, or onboarding milestone..."
            className="min-h-[60px] flex-1"
          />
          <Button type="submit" disabled={savingNote || !noteText.trim()}>
            <MessageSquarePlus className="w-4 h-4" />
            Add Note
          </Button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {customer.customerNotes.map((n) => (
            <div key={n.id} className="clay-inset rounded-xl p-3 space-y-1">
              <p className="text-xs text-foreground">{n.content}</p>
              <p className="text-[10px] text-muted">
                {n.author?.fullName || "Team"} · {formatDateTime(n.createdAt)}
              </p>
            </div>
          ))}
        </div>
      </DashboardCard>

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={customer}
        employees={employees}
        onSaved={() => void refresh()}
      />

      <FormDialog
        open={contactOpen}
        onOpenChange={setContactOpen}
        title="Add Customer Contact"
        description={`Link a stakeholder to ${customer.company}`}
      >
        <form onSubmit={handleAddContact} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>First Name *</Label>
              <Input
                required
                value={contactForm.firstName}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, firstName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Last Name *</Label>
              <Input
                required
                value={contactForm.lastName}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, lastName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input
                required
                type="email"
                value={contactForm.email}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, email: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input
                value={contactForm.phone}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, phone: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Job Title</Label>
              <Input
                value={contactForm.jobTitle}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, jobTitle: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Department</Label>
              <Input
                value={contactForm.department}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, department: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="isPrimary"
              checked={contactForm.isPrimary}
              onCheckedChange={(v) =>
                setContactForm((p) => ({ ...p, isPrimary: Boolean(v) }))
              }
            />
            <Label htmlFor="isPrimary">Set as primary account contact</Label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setContactOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Contact</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
