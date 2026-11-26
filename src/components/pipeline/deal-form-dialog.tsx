"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { createDealSchema } from "@/lib/validations/deal";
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

type DealFormValues = z.input<typeof createDealSchema>;

export interface StageOption {
  id: string;
  name: string;
  color: string;
  probability: number;
  isWon: boolean;
  isLost: boolean;
}

export interface DealRecord {
  id: string;
  title: string;
  value: number;
  currency: string;
  customerId: string | null;
  leadId: string | null;
  assignedToId: string | null;
  pipelineId: string;
  stageId: string;
  probability: number;
  expectedCloseDate: string | null;
  status: "OPEN" | "WON" | "LOST";
  description: string | null;
  notes: string | null;
  stage?: { id: string; name: string; color: string };
  customer?: { id: string; name: string; company: string } | null;
  lead?: { id: string; firstName: string; lastName: string } | null;
  assignedTo?: { id: string; fullName: string; avatarUrl?: string | null } | null;
}

export function DealFormDialog({
  open,
  onOpenChange,
  deal,
  defaultStageId,
  stages,
  customers,
  leads,
  employees,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: DealRecord | null;
  defaultStageId?: string;
  stages: StageOption[];
  customers: { id: string; company: string }[];
  leads: { id: string; firstName: string; lastName: string }[];
  employees: EmployeeOption[];
  onSaved: () => void;
}) {
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<DealFormValues>({
    resolver: zodResolver(createDealSchema),
    defaultValues: {
      title: deal?.title ?? "",
      value: deal?.value ?? 0,
      currency: deal?.currency ?? "USD",
      customerId: deal?.customerId ?? null,
      leadId: deal?.leadId ?? null,
      assignedToId: deal?.assignedToId ?? null,
      stageId: deal?.stageId ?? defaultStageId ?? stages[0]?.id,
      probability: deal?.probability ?? stages[0]?.probability ?? 20,
      expectedCloseDate: deal?.expectedCloseDate
        ? deal.expectedCloseDate.slice(0, 10)
        : "",
      description: deal?.description ?? "",
      notes: deal?.notes ?? "",
    },
  });

  React.useEffect(() => {
    if (open) {
      const stageId = deal?.stageId ?? defaultStageId ?? stages[0]?.id;
      const st = stages.find((s) => s.id === stageId);
      form.reset({
        title: deal?.title ?? "",
        value: deal?.value ?? 0,
        currency: deal?.currency ?? "USD",
        customerId: deal?.customerId ?? null,
        leadId: deal?.leadId ?? null,
        assignedToId: deal?.assignedToId ?? null,
        stageId,
        probability: deal?.probability ?? st?.probability ?? 20,
        expectedCloseDate: deal?.expectedCloseDate
          ? deal.expectedCloseDate.slice(0, 10)
          : "",
        description: deal?.description ?? "",
        notes: deal?.notes ?? "",
      });
    }
  }, [open, deal, defaultStageId, stages, form]);

  async function onSubmit(values: DealFormValues) {
    setSubmitting(true);
    try {
      const url = deal ? `/api/deals/${deal.id}` : "/api/deals";
      const method = deal ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          expectedCloseDate: values.expectedCloseDate || null,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to save deal");
        return;
      }
      toast.success(deal ? "Deal updated" : "Deal created");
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
      title={deal ? "Edit Deal" : "Create Pipeline Deal"}
      description="Track deal value, closing probability, stage, and linked account."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="dealTitle">Deal Title *</Label>
            <Input
              id="dealTitle"
              placeholder="Acme Corp — Enterprise Expansion"
              {...form.register("title")}
            />
            {form.formState.errors.title && (
              <p className="text-xs text-danger">
                {form.formState.errors.title.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dealValue">Deal Value ($)</Label>
            <Input
              id="dealValue"
              type="number"
              min="0"
              step="100"
              {...form.register("value")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Pipeline Stage</Label>
            <Select
              value={form.watch("stageId") || ""}
              onValueChange={(v) => {
                form.setValue("stageId", v);
                const st = stages.find((s) => s.id === v);
                if (st) form.setValue("probability", st.probability);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {stages.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} ({s.probability}%)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dealProb">Probability (%)</Label>
            <Input
              id="dealProb"
              type="number"
              min="0"
              max="100"
              {...form.register("probability")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dealCloseDate">Expected Close Date</Label>
            <Input
              id="dealCloseDate"
              type="date"
              {...form.register("expectedCloseDate")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Customer</Label>
            <Select
              value={form.watch("customerId") || "NONE"}
              onValueChange={(v) =>
                form.setValue("customerId", v === "NONE" ? null : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">None</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.company}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Related Lead</Label>
            <Select
              value={form.watch("leadId") || "NONE"}
              onValueChange={(v) =>
                form.setValue("leadId", v === "NONE" ? null : v)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">None</SelectItem>
                {leads.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.firstName} {l.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Assigned Owner</Label>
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dealDesc">Description</Label>
          <Textarea id="dealDesc" {...form.register("description")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dealNotes">Notes</Label>
          <Textarea id="dealNotes" {...form.register("notes")} />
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
            {submitting ? "Saving..." : deal ? "Save Deal" : "Create Deal"}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
