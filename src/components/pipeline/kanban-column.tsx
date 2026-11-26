"use client";

import * as React from "react";
import { useDroppable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatCompactCurrency } from "@/lib/utils/format";
import type { DealRecord, StageOption } from "./deal-form-dialog";
import { KanbanCard } from "./kanban-card";

export function KanbanColumn({
  stage,
  deals,
  allStages,
  totalValue,
  onAddDeal,
  onMoveStage,
}: {
  stage: StageOption;
  deals: DealRecord[];
  allStages: StageOption[];
  totalValue: number;
  onAddDeal: (stageId: string) => void;
  onMoveStage: (dealId: string, stageId: string) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: stage.id,
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "w-[295px] shrink-0 clay-card p-3.5 flex flex-col gap-3 transition-all",
        isOver ? "ring-2 ring-primary bg-primary/[0.06]" : ""
      )}
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-primary/10">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: stage.color }}
          />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-foreground truncate">
              {stage.name}
            </h3>
            <p className="text-[11px] font-semibold text-muted">
              {deals.length} {deals.length === 1 ? "deal" : "deals"} ·{" "}
              {formatCompactCurrency(totalValue)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onAddDeal(stage.id)}
          aria-label={`Add deal to ${stage.name}`}
          className="h-7 w-7 rounded-lg clay-card-sm flex items-center justify-center text-muted hover:text-primary cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 min-h-[180px]">
        {deals.length === 0 ? (
          <div className="h-28 rounded-xl border border-dashed border-primary/20 flex items-center justify-center text-[11px] text-muted">
            Drop deal here
          </div>
        ) : (
          deals.map((deal) => (
            <KanbanCard
              key={deal.id}
              deal={deal}
              stages={allStages}
              onMoveStage={onMoveStage}
            />
          ))
        )}
      </div>
    </div>
  );
}
