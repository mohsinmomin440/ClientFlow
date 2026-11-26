"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  createLeadSchema,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PRIORITIES,
} from "@/lib/validations/lead";
import { FormDialog } from "@/components/shared/form-dialog";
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

type LeadFormValues = z.input<typeof createLeadSchema>;

export interface EmployeeOption {
  id: string;
  fullName: string;
}

export interface LeadRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  source: (typeof LEAD_SOURCES)[number];
  industry: string | null;
  status: (typeof LEAD_STATUSES)[number];
  priority: (typeof PRIORITIES)[number];
  assignedToId: string | null;
  estimatedValue: number;
  notes: string | null;
  createdAt: string;
  assignedTo?: { id: string; fullName: string; avatarUrl?: string | null } | null;
}

export function LeadFormDialog({
  open,
  onOpenChange,
  lead,
  employees,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: LeadRecord | null;
  employees: EmployeeOption[];
  onSaved: () => void;
}) {
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<LeadFormValues>({
    resolver: zodResolver(createLeadSchema),
    defaultValues: {
      firstName: lead?.firstName ?? "",
      lastName: lead?.lastName ?? "",
      email: lead?.email ?? "",
      phone: lead?.phone ?? "",
      company: lead?.company ?? "",
      jobTitle: lead?.jobTitle ?? "",
      source: lead?.source ?? "WEBSITE",
      industry: lead?.industry ?? "",
      status: lead?.status ?? "NEW",
      priority: lead?.priority ?? "MEDIUM",
      assignedToId: lead?.assignedToId ?? null,
      estimatedValue: lead?.estimatedValue ?? 0,
      notes: lead?.notes ?? "",
    },
  });

  React.useEffect(() => {
    if (open) {
      form.reset({
        firstName: lead?.firstName ?? "",
        lastName: lead?.lastName ?? "",
        email: lead?.email ?? "",
        phone: lead?.phone ?? "",
        company: lead?.company ?? "",
        jobTitle: lead?.jobTitle ?? "",
        source: lead?.source ?? "WEBSITE",
        industry: lead?.industry ?? "",
        status: lead?.status ?? "NEW",
        priority: lead?.priority ?? "MEDIUM",
        assignedToId: lead?.assignedToId ?? null,
        estimatedValue: lead?.estimatedValue ?? 0,
        notes: lead?.notes ?? "",
      });
    }
  }, [open, lead, form]);

  async function onSubmit(values: LeadFormValues) {
    setSubmitting(true);
    try {
      const url = lead ? `/api/leads/${lead.id}` : "/api/leads";
      const method = lead ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to save lead");
        return;
      }
      toast.success(lead ? "Lead updated" : "Lead created");
      onOpenChange(false);
      onSaved();
    } catch {
      toast.error("Request failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={lead ? "Edit Lead" : "Create New Lead"}
      description="Capture prospect contact, source, priority, and revenue estimate."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="firstName">First Name *</Label>
            <Input id="firstName" {...form.register("firstName")} />
            {form.formState.errors.firstName && (
              <p className="text-xs text-danger">
                {form.formState.errors.firstName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lastName">Last Name *</Label>
            <Input id="lastName" {...form.register("lastName")} />
            {form.formState.errors.lastName && (
              <p className="text-xs text-danger">
                {form.formState.errors.lastName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email *</Label>
            <Input id="email" type="email" {...form.register("email")} />
            {form.formState.errors.email && (
              <p className="text-xs text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" {...form.register("phone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="company">Company</Label>
            <Input id="company" {...form.register("company")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="jobTitle">Job Title</Label>
            <Input id="jobTitle" {...form.register("jobTitle")} />
          </div>
          <div className="space-y-1.5">
            <Label>Source</Label>
            <Select
              value={form.watch("source")}
              onValueChange={(v) =>
                form.setValue("source", v as (typeof LEAD_SOURCES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_SOURCES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s.replace(/_/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="industry">Industry</Label>
            <Input id="industry" {...form.register("industry")} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={form.watch("status")}
              onValueChange={(v) =>
                form.setValue("status", v as (typeof LEAD_STATUSES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Priority</Label>
            <Select
              value={form.watch("priority")}
              onValueChange={(v) =>
                form.setValue("priority", v as (typeof PRIORITIES)[number])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Assigned Employee</Label>
            <Select
              value={form.watch("assignedToId") || "UNASSIGNED"}
              onValueChange={(v) =>
                form.setValue("assignedToId", v === "UNASSIGNED" ? null : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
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
          <div className="space-y-1.5">
            <Label htmlFor="estimatedValue">Estimated Value ($)</Label>
            <Input
              id="estimatedValue"
              type="number"
              min="0"
              step="100"
              {...form.register("estimatedValue")}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" {...form.register("notes")} />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving..." : lead ? "Save Changes" : "Create Lead"}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
