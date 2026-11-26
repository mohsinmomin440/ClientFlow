import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function DashboardCard({
  title,
  subtitle,
  action,
  icon,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("clay-card p-5 flex flex-col", className)}>
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon ? (
            <div className="w-8 h-8 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
              {icon}
            </div>
          ) : null}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground truncate">{title}</h3>
            {subtitle ? (
              <p className="text-xs text-muted truncate">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  headerRight,
  icon,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <DashboardCard
      title={title}
      subtitle={subtitle}
      action={headerRight}
      icon={icon}
      className={className}
    >
      {children}
    </DashboardCard>
  );
}

const TINT_MAP = {
  blue: {
    card: "kpi-tint-blue",
    icon: "clay-icon-blue",
    stroke: "#448BFA",
    fill: "rgba(68, 139, 250, 0.22)",
  },
  green: {
    card: "kpi-tint-green",
    icon: "clay-icon-green",
    stroke: "#27C995",
    fill: "rgba(39, 201, 149, 0.22)",
  },
  purple: {
    card: "kpi-tint-purple",
    icon: "clay-icon-purple",
    stroke: "#7054E8",
    fill: "rgba(112, 84, 232, 0.22)",
  },
  orange: {
    card: "kpi-tint-orange",
    icon: "clay-icon-orange",
    stroke: "#F5A35B",
    fill: "rgba(245, 163, 91, 0.22)",
  },
} as const;

export function StatCard({
  title,
  value,
  change,
  periodLabel = "vs prev period",
  icon,
  tone = "blue",
  sparkline = [3, 5, 4, 7, 6, 9, 11],
}: {
  title: string;
  value: string | number;
  change?: number;
  periodLabel?: string;
  icon: React.ReactNode;
  tone?: keyof typeof TINT_MAP;
  sparkline?: number[];
}) {
  const palette = TINT_MAP[tone];
  const isPositive = (change ?? 0) >= 0;

  const points = sparkline.length > 1 ? sparkline : [0, 1, 2, 3, 4];
  const max = Math.max(1, ...points);
  const width = 96;
  const height = 38;
  const coords = points.map((p, idx) => {
    const x = (idx / (points.length - 1)) * width;
    const y = height - 4 - (p / max) * (height - 10);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePath = `M ${coords.join(" L ")}`;
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;

  return (
    <div
      className={cn(
        "clay-card p-5 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5",
        palette.card
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={cn(
              "w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0",
              palette.icon
            )}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <div className="text-2xl font-extrabold tracking-tight text-foreground">
              {value}
            </div>
            <p className="text-xs font-semibold text-muted truncate">{title}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        {change !== undefined ? (
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <span
              className={cn(
                "inline-flex items-center gap-0.5",
                isPositive ? "text-success" : "text-danger"
              )}
            >
              {isPositive ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5" />
              )}
              {isPositive ? "+" : ""}
              {change}%
            </span>
            <span className="text-[11px] font-medium text-muted">
              {periodLabel}
            </span>
          </div>
        ) : (
          <span className="text-[11px] font-medium text-muted">
            {periodLabel}
          </span>
        )}

        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="shrink-0 overflow-visible"
          aria-hidden="true"
        >
          <path d={areaPath} fill={palette.fill} />
          <path
            d={linePath}
            fill="none"
            stroke={palette.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}
