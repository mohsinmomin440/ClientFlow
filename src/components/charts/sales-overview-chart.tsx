"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactCurrency, formatCurrency } from "@/lib/utils/format";

export interface SalesSeriesPoint {
  label: string;
  revenue: number;
  leads: number;
}

export function SalesOverviewChart({ data }: { data: SalesSeriesPoint[] }) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[240px] w-full rounded-2xl bg-primary/5 animate-pulse" />
    );
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="clientflowRevGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#448BFA" stopOpacity={0.42} />
              <stop offset="65%" stopColor="#7054E8" stopOpacity={0.14} />
              <stop offset="95%" stopColor="#7054E8" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="rgba(129, 137, 165, 0.16)"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#8189A5", fontSize: 11, fontWeight: 500 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#8189A5", fontSize: 11, fontWeight: 500 }}
            tickFormatter={(v) => formatCompactCurrency(Number(v))}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--surface)",
              borderColor: "rgba(112, 84, 232, 0.25)",
              borderRadius: "14px",
              boxShadow: "0 14px 30px rgba(15, 23, 42, 0.18)",
              fontSize: "12px",
            }}
            formatter={(value: unknown, name: unknown) => [
              name === "revenue" ? formatCurrency(Number(value)) : String(value),
              name === "revenue" ? "Won Revenue" : "New Leads",
            ]}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#448BFA"
            strokeWidth={3}
            fill="url(#clientflowRevGradient)"
            activeDot={{
              r: 6,
              fill: "#7054E8",
              stroke: "#ffffff",
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
