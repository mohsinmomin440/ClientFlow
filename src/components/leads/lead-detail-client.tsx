"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  Edit3,
  Mail,
  MessageSquarePlus,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { CUSTOMER_TYPES } from "@/lib/validations/customer";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badge";
import { DashboardCard } from "@/components/shared/dashboard-card";
import { FormDialog } from "@/components/shared/form-dialog";
import {
  EmployeeOption,
  LeadFormDialog,
  LeadRecord,
} from "@/components/leads/lead-form-dialog";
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
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

interface LeadDetail extends LeadRecord {
  convertedCustomer: { id: string; name: string; company: string } | null;
  leadNotes: {
    id: string;
    content: string;
    createdAt: string;
    author: { fullName: string } | null;
  }[];
  activities: {
    id: string;
    type: string;
    description: string;
    createdAt: string;
    actor: { fullName: string } | null;
  }[];
  deals: {
    id: string;
    title: string;
    value: number;
    stage: { name: string; color: string };
  }[];
}

export function LeadDetailClient({
  initialLead,
  employees,
}: {
  initialLead: LeadDetail;
  employees: EmployeeOption[];
}) {
  const router = useRouter();
  const [lead, setLead] = React.useState<LeadDetail>(initialLead);
  const [noteText, setNoteText] = React.useState("");
  const [addingNote, setAddingNote] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);
  const [convertOpen, setConvertOpen] = React.useState(false);
  const [converting, setConverting] = React.useState(false);
  const [customerType, setCustomerType] =
    React.useState<(typeof CUSTOMER_TYPES)[number]>("SMB");
  const [createDeal, setCreateDeal] = React.useState(true);
  const [dealTitle, setDealTitle] = React.useState(
    `${initialLead.company || initialLead.firstName} — CRM Deal`
  );

  async function refreshLead() {
    const res = await fetch(`/api/leads/${lead.id}`, { cache: "no-store" });
    const json = await res.json();
    if (json.success) {
      setLead(json.data);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setAddingNote(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/notes`, {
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
      toast.success("Note added");
      void refreshLead();
    } finally {
      setAddingNote(false);
    }
  }

  async function handleConvert(e: React.FormEvent) {
    e.preventDefault();
    setConverting(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerType,
          createDeal,
          dealTitle,
          dealValue: lead.estimatedValue,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Conversion failed");
        return;
      }
      toast.success("Lead converted to customer!");
      setConvertOpen(false);
      router.push(`/customers/${json.data.customer.id}`);
      router.refresh();
    } finally {
      setConverting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/leads" aria-label="Back to leads">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-extrabold text-foreground">
                {lead.firstName} {lead.lastName}
              </h1>
              <StatusBadge status={lead.status} />
              <PriorityBadge priority={lead.priority} />
            </div>
            <p className="text-xs text-muted mt-0.5">
              {lead.jobTitle || "Prospect"} at {lead.company || "Independent"} ·
              Source: {lead.source.replace(/_/g, " ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Edit3 className="w-4 h-4" />
            Edit Lead
          </Button>
          {lead.convertedCustomer ? (
            <Button variant="success" asChild>
              <Link href={`/customers/${lead.convertedCustomer.id}`}>
                <Building2 className="w-4 h-4" />
                View Customer ({lead.convertedCustomer.company})
              </Link>
            </Button>
          ) : (
            <Button onClick={() => setConvertOpen(true)}>
              <ArrowRightLeft className="w-4 h-4" />
              Convert to Customer
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <DashboardCard title="Lead Profile">
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" /> Email
              </dt>
              <dd className="font-semibold text-foreground">{lead.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" /> Phone
              </dt>
              <dd className="font-semibold text-foreground">
                {lead.phone || "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Estimated Value</dt>
              <dd className="font-extrabold text-primary">
                {formatCurrency(lead.estimatedValue)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Assigned To</dt>
              <dd className="font-semibold text-foreground">
                {lead.assignedTo?.fullName || "Unassigned"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Industry</dt>
              <dd className="font-semibold text-foreground">
                {lead.industry || "—"}
              </dd>
            </div>
          </dl>
          {lead.notes && (
            <div className="mt-4 pt-3 border-t text-xs text-muted">
              <p className="font-bold text-foreground mb-1">Summary Notes</p>
              <p>{lead.notes}</p>
            </div>
          )}
        </DashboardCard>

        <DashboardCard title="Notes & Follow-up Context">
          <form onSubmit={handleAddNote} className="space-y-2.5 mb-4">
            <Textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write a call summary or internal note..."
              className="min-h-[72px]"
            />
            <Button
              type="submit"
              size="sm"
              disabled={addingNote || !noteText.trim()}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              {addingNote ? "Saving..." : "Add Note"}
            </Button>
          </form>

          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {lead.leadNotes.length === 0 ? (
              <p className="text-xs text-muted">No notes logged yet.</p>
            ) : (
              lead.leadNotes.map((n) => (
                <div key={n.id} className="clay-inset rounded-xl p-3 space-y-1">
                  <p className="text-xs text-foreground">{n.content}</p>
                  <p className="text-[10px] text-muted">
                    {n.author?.fullName || "Team Member"} ·{" "}
                    {formatDateTime(n.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </DashboardCard>

        <DashboardCard title="Activity Timeline">
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {lead.activities.length === 0 ? (
              <p className="text-xs text-muted">No activity recorded yet.</p>
            ) : (
              lead.activities.map((a) => (
                <div key={a.id} className="flex items-start gap-2.5 text-xs">
                  <span className="mt-1 w-2 h-2 rounded-full bg-primary shrink-0" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {a.description}
                    </p>
                    <p className="text-[10px] text-muted">
                      {a.actor?.fullName || "System"} ·{" "}
                      {formatDateTime(a.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </DashboardCard>
      </div>

      <LeadFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        lead={lead}
        employees={employees}
        onSaved={() => void refreshLead()}
      />

      <FormDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        title="Convert Lead to Customer"
        description="Creates an isolated Customer + Primary Contact record inside your organization."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConvert} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Customer Segment</Label>
            <Select
              value={customerType}
              onValueChange={(v) =>
                setCustomerType(v as (typeof CUSTOMER_TYPES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CUSTOMER_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2.5">
            <Checkbox
              id="createDeal"
              checked={createDeal}
              onCheckedChange={(v) => setCreateDeal(Boolean(v))}
            />
            <Label htmlFor="createDeal">
              Also create a Sales Pipeline Deal ({formatCurrency(lead.estimatedValue)})
            </Label>
          </div>

          {createDeal && (
            <div className="space-y-1.5">
              <Label htmlFor="dealTitle">Deal Title</Label>
              <Input
                id="dealTitle"
                value={dealTitle}
                onChange={(e) => setDealTitle(e.target.value)}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConvertOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={converting}>
              {converting ? "Converting..." : "Confirm Conversion"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
