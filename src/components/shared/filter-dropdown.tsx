"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface FilterOption {
  label: string;
  value: string;
}

export function FilterDropdown({
  value,
  onValueChange,
  placeholder,
  options,
  allLabel = "All",
  className,
}: {
  value: string;
  onValueChange: (val: string) => void;
  placeholder: string;
  options: FilterOption[];
  allLabel?: string;
  className?: string;
}) {
  return (
    <Select
      value={value || "ALL"}
      onValueChange={(v) => onValueChange(v === "ALL" ? "" : v)}
    >
      <SelectTrigger className={className ?? "w-[170px]"}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">{allLabel}</SelectItem>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
