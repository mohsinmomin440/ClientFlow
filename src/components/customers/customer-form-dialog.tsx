"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  createCustomerSchema,
  CUSTOMER_TYPES,
} from "@/lib/validations/customer";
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
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";

type CustomerFormValues = z.input<typeof createCustomerSchema>;

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string;
  industry: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  website: string | null;
  customerType: (typeof CUSTOMER_TYPES)[number];
  notes: string | null;
  assignedToId: string | null;
  createdAt: string;
  assignedTo?: { id: string; fullName: string } | null;
  _count?: { contacts: number; deals: number; tasks: number };
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  employees,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerRecord | null;
  employees: EmployeeOption[];
  onSaved: () => void;
}) {
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(createCustomerSchema),
    defaultValues: {
      name: customer?.name ?? "",
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
      company: customer?.company ?? "",
      industry: customer?.industry ?? "",
      address: customer?.address ?? "",
      city: customer?.city ?? "",
      state: customer?.state ?? "",
      country: customer?.country ?? "",
      website: customer?.website ?? "",
      customerType: customer?.customerType ?? "SMB",
      assignedToId: customer?.assignedToId ?? null,
      notes: customer?.notes ?? "",
    },
  });

  React.useEffect(() => {
    if (open) {
      form.reset({
        name: customer?.name ?? "",
        email: customer?.email ?? "",
        phone: customer?.phone ?? "",
        company: customer?.company ?? "",
        industry: customer?.industry ?? "",
        address: customer?.address ?? "",
        city: customer?.city ?? "",
        state: customer?.state ?? "",
        country: customer?.country ?? "",
        website: customer?.website ?? "",
        customerType: customer?.customerType ?? "SMB",
        assignedToId: customer?.assignedToId ?? null,
        notes: customer?.notes ?? "",
      });
    }
  }, [open, customer, form]);

  async function onSubmit(values: CustomerFormValues) {
    setSubmitting(true);
    try {
      const url = customer ? `/api/customers/${customer.id}` : "/api/customers";
      const method = customer ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to save customer");
        return;
      }
      toast.success(customer ? "Customer updated" : "Customer added");
      onOpenChange(false);
      onSaved();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={customer ? "Edit Customer" : "Add Customer"}
      description="Maintain account details, location, segment, and account owner."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="custName">Customer Name *</Label>
            <Input id="custName" {...form.register("name")} />
            {form.formState.errors.name && (
              <p className="text-xs text-danger">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custCompany">Company *</Label>
            <Input id="custCompany" {...form.register("company")} />
            {form.formState.errors.company && (
              <p className="text-xs text-danger">
                {form.formState.errors.company.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custEmail">Email *</Label>
            <Input id="custEmail" type="email" {...form.register("email")} />
            {form.formState.errors.email && (
              <p className="text-xs text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custPhone">Phone</Label>
            <Input id="custPhone" {...form.register("phone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custIndustry">Industry</Label>
            <Input id="custIndustry" {...form.register("industry")} />
          </div>
          <div className="space-y-1.5">
            <Label>Customer Type</Label>
            <Select
              value={form.watch("customerType")}
              onValueChange={(v) =>
                form.setValue(
                  "customerType",
                  v as (typeof CUSTOMER_TYPES)[number]
                )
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
          <div className="space-y-1.5">
            <Label htmlFor="custWebsite">Website</Label>
            <Input
              id="custWebsite"
              placeholder="https://example.com"
              {...form.register("website")}
            />
            {form.formState.errors.website && (
              <p className="text-xs text-danger">
                {form.formState.errors.website.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Account Owner</Label>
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
            <Label htmlFor="custCity">City</Label>
            <Input id="custCity" {...form.register("city")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="custCountry">Country</Label>
            <Input id="custCountry" {...form.register("country")} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="custAddress">Street Address</Label>
          <Input id="custAddress" {...form.register("address")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="custNotes">Notes</Label>
          <Textarea id="custNotes" {...form.register("notes")} />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting
              ? "Saving..."
              : customer
                ? "Save Customer"
                : "Create Customer"}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
