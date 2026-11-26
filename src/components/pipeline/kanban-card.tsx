"use client";

import * as React from "react";
import Link from "next/link";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, GripVertical, MoveRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatCurrency, formatDate, getInitials } from "@/lib/utils/format";
import type { DealRecord, StageOption } from "./deal-form-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function KanbanCard({
  deal,
  stages,
  onMoveStage,
  isOverlay = false,
}: {
  deal: DealRecord;
  stages: StageOption[];
  onMoveStage: (dealId: string, stageId: string) => void;
  isOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: deal.id,
      data: { deal },
    });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? undefined : style}
      className="clay-card-sm p-3.5 space-y-2.5 transition-shadow hover:ring-2 hover:ring-primary/30"
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/deals/${deal.id}`}
          className="text-xs font-bold text-foreground hover:text-primary leading-snug line-clamp-2"
        >
          {deal.title}
        </Link>
        <button
          type="button"
          aria-label={`Drag ${deal.title}`}
          className="p-1 text-muted hover:text-foreground cursor-grab active:cursor-grabbing shrink-0"
          {...(isOverlay ? {} : { ...listeners, ...attributes })}
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-primary">
          {formatCurrency(deal.value)}
        </span>
        <span className="rounded-full bg-surface-soft px-2 py-0.5 text-[10px] font-bold text-muted">
          {deal.probability}% prob
        </span>
      </div>

      {deal.customer?.company && (
        <p className="text-[11px] font-medium text-muted truncate">
          {deal.customer.company}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-primary/10">
        <div className="flex items-center gap-1.5 min-w-0">
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-[9px]">
              {getInitials(deal.assignedTo?.fullName || "UN")}
            </AvatarFallback>
          </Avatar>
          <span className="text-[10px] text-muted truncate">
            {deal.assignedTo?.fullName || "Unassigned"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deal.expectedCloseDate && (
            <span className="inline-flex items-center gap-1 text-[10px] text-muted">
              <Calendar className="w-3 h-3" />
              {formatDate(deal.expectedCloseDate)}
            </span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Move ${deal.title} to another stage`}
                className="p-1 rounded-lg hover:bg-primary/10 text-muted hover:text-primary cursor-pointer"
              >
                <MoveRight className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {stages.map((s) => (
                <DropdownMenuItem
                  key={s.id}
                  disabled={s.id === deal.stageId}
                  onClick={() => onMoveStage(deal.id, s.id)}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  Move to {s.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
