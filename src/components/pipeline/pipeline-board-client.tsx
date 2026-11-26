"use client";

import * as React from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Plus, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { formatCompactCurrency } from "@/lib/utils/format";
import { KanbanColumn } from "./kanban-column";
import { KanbanCard } from "./kanban-card";
import {
  DealFormDialog,
  DealRecord,
  StageOption,
} from "./deal-form-dialog";
import type { EmployeeOption } from "@/components/leads/lead-form-dialog";

export interface PipelineStageWithDeals extends StageOption {
  deals: DealRecord[];
  totalValue: number;
  count: number;
}

export interface PipelineBoardData {
  pipeline: { id: string; name: string };
  stages: PipelineStageWithDeals[];
  analytics: {
    totalPipelineValue: number;
    weightedPipelineValue: number;
    wonDealsCount: number;
    lostDealsCount: number;
    wonRevenue: number;
    conversionRate: number;
    averageDealValue: number;
  };
}

export function PipelineBoardClient({
  initialBoard,
  customers,
  leads,
  employees,
  canCreate,
}: {
  initialBoard: PipelineBoardData;
  customers: { id: string; company: string }[];
  leads: { id: string; firstName: string; lastName: string }[];
  employees: EmployeeOption[];
  canCreate: boolean;
}) {
  const [board, setBoard] = React.useState<PipelineBoardData>(initialBoard);
  const [activeDeal, setActiveDeal] = React.useState<DealRecord | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [defaultStageId, setDefaultStageId] = React.useState<string | undefined>();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const reloadBoard = React.useCallback(async () => {
    const res = await fetch("/api/deals?view=board", { cache: "no-store" });
    const json = await res.json();
    if (json.success) {
      setBoard(json.data);
    }
  }, []);

  const moveDealOptimistic = React.useCallback(
    async (dealId: string, targetStageId: string) => {
      const sourceStage = board.stages.find((s) =>
        s.deals.some((d) => d.id === dealId)
      );
      if (!sourceStage || sourceStage.id === targetStageId) return;

      const movingDeal = sourceStage.deals.find((d) => d.id === dealId);
      const targetStage = board.stages.find((s) => s.id === targetStageId);
      if (!movingDeal || !targetStage) return;

      const snapshot = board;

      // Optimistic UI move
      const nextStages = board.stages.map((stage) => {
        if (stage.id === sourceStage.id) {
          const remaining = stage.deals.filter((d) => d.id !== dealId);
          return {
            ...stage,
            deals: remaining,
            count: remaining.length,
            totalValue: remaining.reduce((sum, d) => sum + d.value, 0),
          };
        }
        if (stage.id === targetStageId) {
          const updatedDeal: DealRecord = {
            ...movingDeal,
            stageId: targetStageId,
            probability: targetStage.probability,
            status: targetStage.isWon
              ? "WON"
              : targetStage.isLost
                ? "LOST"
                : "OPEN",
          };
          const nextDeals = [updatedDeal, ...stage.deals];
          return {
            ...stage,
            deals: nextDeals,
            count: nextDeals.length,
            totalValue: nextDeals.reduce((sum, d) => sum + d.value, 0),
          };
        }
        return stage;
      });

      setBoard({ ...board, stages: nextStages });

      try {
        const res = await fetch(`/api/deals/${dealId}/stage`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stageId: targetStageId }),
        });
        const json = await res.json();
        if (!json.success) {
          throw new Error(json.error?.message || "Failed to update stage");
        }
        toast.success(`Moved "${movingDeal.title}" to ${targetStage.name}`);
        void reloadBoard();
      } catch (err) {
        // Rollback optimistic update on failure
        setBoard(snapshot);
        toast.error(
          err instanceof Error
            ? err.message
            : "Stage move failed; changes rolled back"
        );
      }
    },
    [board, reloadBoard]
  );

  function handleDragStart(event: DragStartEvent) {
    const deal = event.active.data.current?.deal as DealRecord | undefined;
    if (deal) setActiveDeal(deal);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over) return;
    void moveDealOptimistic(String(active.id), String(over.id));
  }

  const allStages: StageOption[] = board.stages.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    probability: s.probability,
    isWon: s.isWon,
    isLost: s.isLost,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales Pipeline"
        description={`${board.pipeline.name} — Drag deals across stages with real-time PostgreSQL persistence.`}
        actions={
          canCreate ? (
            <Button
              onClick={() => {
                setDefaultStageId(allStages[0]?.id);
                setFormOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              New Deal
            </Button>
          ) : undefined
        }
      />

      {/* Pipeline Analytics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="clay-card-sm p-3.5">
          <p className="text-[11px] font-semibold text-muted">Pipeline Value</p>
          <p className="text-lg font-extrabold text-foreground mt-0.5">
            {formatCompactCurrency(board.analytics.totalPipelineValue)}
          </p>
        </div>
        <div className="clay-card-sm p-3.5">
          <p className="text-[11px] font-semibold text-muted">Weighted Forecast</p>
          <p className="text-lg font-extrabold text-primary mt-0.5">
            {formatCompactCurrency(board.analytics.weightedPipelineValue)}
          </p>
        </div>
        <div className="clay-card-sm p-3.5">
          <p className="text-[11px] font-semibold text-muted">Won Revenue</p>
          <p className="text-lg font-extrabold text-success mt-0.5">
            {formatCompactCurrency(board.analytics.wonRevenue)}
          </p>
        </div>
        <div className="clay-card-sm p-3.5">
          <p className="text-[11px] font-semibold text-muted">Won / Lost</p>
          <p className="text-lg font-extrabold text-foreground mt-0.5">
            {board.analytics.wonDealsCount} / {board.analytics.lostDealsCount}
          </p>
        </div>
        <div className="clay-card-sm p-3.5">
          <p className="text-[11px] font-semibold text-muted">Win Rate</p>
          <p className="text-lg font-extrabold text-success mt-0.5 inline-flex items-center gap-1">
            <TrendingUp className="w-4 h-4" />
            {board.analytics.conversionRate}%
          </p>
        </div>
        <div className="clay-card-sm p-3.5">
          <p className="text-[11px] font-semibold text-muted">Avg Deal Value</p>
          <p className="text-lg font-extrabold text-foreground mt-0.5">
            {formatCompactCurrency(board.analytics.averageDealValue)}
          </p>
        </div>
      </div>

      {/* Kanban Board */}
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex items-start gap-4 overflow-x-auto pb-4">
          {board.stages.map((stage) => (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              deals={stage.deals}
              allStages={allStages}
              totalValue={stage.totalValue}
              onAddDeal={(sid) => {
                setDefaultStageId(sid);
                setFormOpen(true);
              }}
              onMoveStage={(dealId, sid) => void moveDealOptimistic(dealId, sid)}
            />
          ))}
        </div>

        <DragOverlay>
          {activeDeal ? (
            <div className="w-[275px] rotate-2">
              <KanbanCard
                deal={activeDeal}
                stages={allStages}
                onMoveStage={() => {}}
                isOverlay
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <DealFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        defaultStageId={defaultStageId}
        stages={allStages}
        customers={customers}
        leads={leads}
        employees={employees}
        onSaved={() => void reloadBoard()}
      />
    </div>
  );
}
