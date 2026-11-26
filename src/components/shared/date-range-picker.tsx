"use client";

import * as React from "react";
import { Calendar } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import type { DateRangePreset } from "@/server/services/analytics-service";

export function DateRangePicker({
  range,
  from,
  to,
  onChange,
}: {
  range: DateRangePreset;
  from?: string;
  to?: string;
  onChange: (next: { range: DateRangePreset; from?: string; to?: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2 clay-card-sm px-3 py-1 rounded-xl">
        <Calendar className="w-4 h-4 text-primary shrink-0" />
        <Select
          value={range}
          onValueChange={(v) => onChange({ range: v as DateRangePreset, from, to })}
        >
          <SelectTrigger className="border-0 shadow-none bg-transparent h-8 w-[150px] px-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="TODAY">Today</SelectItem>
            <SelectItem value="7D">Last 7 Days</SelectItem>
            <SelectItem value="30D">Last 30 Days</SelectItem>
            <SelectItem value="90D">Last 90 Days</SelectItem>
            <SelectItem value="1Y">This Year</SelectItem>
            <SelectItem value="CUSTOM">Custom Range</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {range === "CUSTOM" && (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Start date"
            value={from ?? ""}
            onChange={(e) => onChange({ range, from: e.target.value, to })}
            className="h-9 w-[145px]"
          />
          <span className="text-xs text-muted">to</span>
          <Input
            type="date"
            aria-label="End date"
            value={to ?? ""}
            onChange={(e) => onChange({ range, from, to: e.target.value })}
            className="h-9 w-[145px]"
          />
        </div>
      )}
    </div>
  );
}
