"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Edit3, XCircle } from "lucide-react";
import { toast } from "sonner";
import { DashboardCard } from "@/components/shared/dashboard-card";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  DealFormDialog,
  DealRecord,
  StageOption,
} from "@/components/pipeline/deal-form-dialog";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils/format";

interface DealDetail extends DealRecord {
  pipeline: { id: string; name: string; stages: StageOption[] };
  activities: {
    id: string;
    description: string;
    createdAt: string;
    actor: { fullName: string } | null;
  }[];
}

export function DealDetailClient({
  initialDeal,
  customers,
  leads,
  employees,
}: {
  initialDeal: DealDetail;
  customers: { id: string; company: string }[];
  leads: { id: string; firstName: string; lastName: string }[];
  employees: EmployeeOption[];
}) {
  const [deal, setDeal] = React.useState<DealDetail>(initialDeal);
  const [editOpen, setEditOpen] = React.useState(false);

  async function refresh() {
    const res = await fetch(`/api/deals/${deal.id}`, { cache: "no-store" });
    const json = await res.json();
    if (json.success) setDeal(json.data);
  }

  async function changeStage(stageId: string) {
    const res = await fetch(`/api/deals/${deal.id}/stage`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stageId }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to update stage");
      return;
    }
    toast.success("Pipeline stage updated");
    void refresh();
  }

  async function markStatus(status: "WON" | "LOST") {
    const res = await fetch(`/api/deals/${deal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to update status");
      return;
    }
    toast.success(`Deal marked as ${status}`);
    void refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/deals" aria-label="Back to deals">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-extrabold text-foreground">
                {deal.title}
              </h1>
              <StatusBadge status={deal.status} />
            </div>
            <p className="text-xs text-muted mt-0.5">
              {formatCurrency(deal.value)} · {deal.probability}% probability ·
              Stage: {deal.stage?.name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {deal.status === "OPEN" && (
            <>
              <Button
                variant="success"
                onClick={() => void markStatus("WON")}
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark Won
              </Button>
              <Button
                variant="danger"
                onClick={() => void markStatus("LOST")}
              >
                <XCircle className="w-4 h-4" />
                Mark Lost
              </Button>
            </>
          )}
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Edit3 className="w-4 h-4" />
            Edit Deal
          </Button>
        </div>
      </div>

      {/* Stage Stepper */}
      <div className="clay-card p-4 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-[600px]">
          {deal.pipeline.stages.map((s) => {
            const active = s.id === deal.stageId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => void changeStage(s.id)}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "clay-nav-active text-white"
                    : "clay-inset text-muted hover:text-foreground"
                }`}
              >
                {s.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DashboardCard title="Deal Details">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Value</dt>
              <dd className="font-extrabold text-primary">
                {formatCurrency(deal.value)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Customer</dt>
              <dd className="font-semibold">
                {deal.customer ? (
                  <Link
                    href={`/customers/${deal.customer.id}`}
                    className="text-primary hover:underline"
                  >
                    {deal.customer.company}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Owner</dt>
              <dd className="font-semibold">
                {deal.assignedTo?.fullName || "Unassigned"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Expected Closing Date</dt>
              <dd className="font-semibold">
                {formatDate(deal.expectedCloseDate)}
              </dd>
            </div>
          </dl>
          {(deal.description || deal.notes) && (
            <div className="mt-4 pt-3 border-t space-y-2 text-xs text-muted">
              {deal.description && <p>{deal.description}</p>}
              {deal.notes && <p>{deal.notes}</p>}
            </div>
          )}
        </DashboardCard>

        <DashboardCard title="Deal Activity History">
          <div className="space-y-3 max-h-72 overflow-y-auto">
            {deal.activities.map((a) => (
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
            ))}
          </div>
        </DashboardCard>
      </div>

      <DealFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        deal={deal}
        stages={deal.pipeline.stages}
        customers={customers}
        leads={leads}
        employees={employees}
        onSaved={() => void refresh()}
      />
    </div>
  );
}
