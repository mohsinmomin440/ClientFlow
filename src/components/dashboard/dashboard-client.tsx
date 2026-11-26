"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  DollarSign,
  Filter,
  Handshake,
  Percent,
  Trophy,
  Users,
} from "lucide-react";
import { DashboardCard, StatCard, ChartCard } from "@/components/shared/dashboard-card";
import { DateRangePicker } from "@/components/shared/date-range-picker";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badge";
import { SalesOverviewChart } from "@/components/charts/sales-overview-chart";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
  formatRelativeTime,
  getInitials,
} from "@/lib/utils/format";
import type { DateRangePreset } from "@/server/services/analytics-service";

export interface DashboardPayload {
  range: DateRangePreset;
  windowLabel: string;
  kpis: {
    totalLeads: { value: number; periodValue: number; change: number; sparkline: number[] };
    totalCustomers: { value: number; periodValue: number; change: number; sparkline: number[] };
    totalRevenue: { value: number; periodValue: number; change: number; sparkline: number[] };
    closedDeals: { value: number; periodValue: number; change: number; sparkline: number[] };
    conversionRate: { value: number; convertedCount: number };
    pendingFollowUps: { value: number; change: number };
  };
  salesSeries: { label: string; revenue: number; leads: number }[];
  pipelineSummary: {
    id: string;
    name: string;
    color: string;
    count: number;
    value: number;
    percentage: number;
  }[];
  recentLeads: {
    id: string;
    firstName: string;
    lastName: string;
    company: string | null;
    status: string;
    createdAt: string;
    estimatedValue: number;
  }[];
  upcomingFollowUps: {
    id: string;
    title: string;
    type: string;
    scheduledAt: string;
    lead: { id: string; firstName: string; lastName: string } | null;
    customer: { id: string; name: string; company: string } | null;
  }[];
  recentActivities: {
    id: string;
    summary: string;
    action: string;
    createdAt: string;
  }[];
  recentDeals: {
    id: string;
    title: string;
    value: number;
    status: string;
    stage: { name: string; color: string };
    customer: { company: string } | null;
  }[];
  pendingTasks: {
    id: string;
    title: string;
    priority: string;
    status: string;
    dueDate: string | null;
    assignedTo: { fullName: string } | null;
  }[];
  teamPerformance: {
    id: string;
    fullName: string;
    jobTitle: string;
    department: string;
    avatarUrl: string | null;
    revenue: number;
    dealsWon: number;
    growth: number;
  }[];
}

const FUNNEL_WIDTHS = ["100%", "84%", "70%", "56%", "44%", "34%"];

export function DashboardClient({
  firstName,
  initialData,
}: {
  firstName: string;
  initialData: DashboardPayload;
}) {
  const [data, setData] = React.useState<DashboardPayload>(initialData);
  const [loading, setLoading] = React.useState(false);
  const [customFrom, setCustomFrom] = React.useState<string | undefined>();
  const [customTo, setCustomTo] = React.useState<string | undefined>();

  async function updateRange(next: {
    range: DateRangePreset;
    from?: string;
    to?: string;
  }) {
    setCustomFrom(next.from);
    setCustomTo(next.to);
    if (next.range === "CUSTOM" && (!next.from || !next.to)) {
      setData((prev) => ({ ...prev, range: "CUSTOM" }));
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        mode: "dashboard",
        range: next.range,
      });
      if (next.from) params.set("from", next.from);
      if (next.to) params.set("to", next.to);

      const res = await fetch(`/api/analytics?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Greeting Header + Date Range Picker */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Welcome back, {firstName}!
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Here&apos;s what&apos;s happening with your CRM · {data.windowLabel}
          </p>
        </div>

        <DateRangePicker
          range={data.range}
          from={customFrom}
          to={customTo}
          onChange={updateRange}
        />
      </div>

      {/* Primary 4 KPI Stat Cards (Matching Reference Mockups) */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 transition-opacity ${
          loading ? "opacity-70" : ""
        }`}
      >
        <StatCard
          title="Total Leads"
          value={data.kpis.totalLeads.value.toLocaleString()}
          change={data.kpis.totalLeads.change}
          periodLabel={`${data.kpis.totalLeads.periodValue} in window`}
          icon={<Users className="w-6 h-6" />}
          tone="blue"
          sparkline={data.kpis.totalLeads.sparkline}
        />
        <StatCard
          title="Customers"
          value={data.kpis.totalCustomers.value.toLocaleString()}
          change={data.kpis.totalCustomers.change}
          periodLabel={`${data.kpis.totalCustomers.periodValue} new`}
          icon={<Handshake className="w-6 h-6" />}
          tone="green"
          sparkline={data.kpis.totalCustomers.sparkline}
        />
        <StatCard
          title="Total Revenue"
          value={formatCompactCurrency(data.kpis.totalRevenue.value)}
          change={data.kpis.totalRevenue.change}
          periodLabel={`${formatCompactCurrency(data.kpis.totalRevenue.periodValue)} period`}
          icon={<DollarSign className="w-6 h-6" />}
          tone="purple"
          sparkline={data.kpis.totalRevenue.sparkline}
        />
        <StatCard
          title="Closed Deals"
          value={data.kpis.closedDeals.value.toLocaleString()}
          change={data.kpis.closedDeals.change}
          periodLabel={`${data.kpis.closedDeals.periodValue} won`}
          icon={<CheckCircle2 className="w-6 h-6" />}
          tone="orange"
          sparkline={data.kpis.closedDeals.sparkline}
        />
      </div>

      {/* Secondary KPI Bar: Conversion Rate + Pending Follow-ups */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="clay-card-sm px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl clay-icon-green text-white flex items-center justify-center shrink-0">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted">Lead Conversion Rate</p>
              <p className="text-xl font-extrabold text-foreground">
                {data.kpis.conversionRate.value}%
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-success bg-success/12 px-3 py-1 rounded-full">
            {data.kpis.conversionRate.convertedCount} converted
          </span>
        </div>

        <Link
          href="/follow-ups"
          className="clay-card-sm px-5 py-4 flex items-center justify-between gap-4 hover:ring-2 hover:ring-primary/25 transition-all"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl clay-icon-orange text-white flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted">Pending Follow-ups</p>
              <p className="text-xl font-extrabold text-foreground">
                {data.kpis.pendingFollowUps.value}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
            Manage Queue <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>

      {/* Middle Row: Sales Overview Chart + Sales Pipeline Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <ChartCard
          title="Sales Overview"
          subtitle={`Won Revenue: ${formatCurrency(data.kpis.totalRevenue.periodValue)}`}
          icon={<BarChart3 className="w-4 h-4" />}
          className="lg:col-span-7"
          headerRight={
            <div className="inline-flex items-center gap-1 clay-inset rounded-xl p-1">
              {(["7D", "30D", "90D", "1Y"] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void updateRange({ range: preset })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    data.range === preset
                      ? "clay-nav-active text-white"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          }
        >
          <SalesOverviewChart data={data.salesSeries} />
        </ChartCard>

        <DashboardCard
          title="Sales Pipeline"
          subtitle="Live deal distribution by stage"
          icon={<Filter className="w-4 h-4" />}
          className="lg:col-span-5"
          action={
            <Link
              href="/pipeline"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View Details <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          {data.pipelineSummary.length === 0 ? (
            <p className="text-xs text-muted py-12 text-center">
              No pipeline stages configured yet.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {data.pipelineSummary.slice(0, 6).map((stage, idx) => (
                <div key={stage.id} className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-6 flex items-center justify-center">
                    <div
                      className="h-8 rounded-xl flex items-center justify-center text-xs font-bold text-white shadow-md transition-all px-3 truncate"
                      style={{
                        width: FUNNEL_WIDTHS[idx] ?? "38%",
                        backgroundColor: stage.color,
                      }}
                    >
                      {stage.count}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center justify-between gap-2 min-w-0">
                    <span className="flex items-center gap-2 text-xs font-semibold text-foreground truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="truncate">{stage.name}</span>
                    </span>
                    <span className="text-xs font-bold text-muted shrink-0">
                      {stage.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>

      {/* Bottom Row 1: Upcoming Follow-ups, Recent Activities, Team Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <DashboardCard
          title="Upcoming Follow-ups"
          icon={<CalendarClock className="w-4 h-4" />}
          action={
            <Link
              href="/follow-ups"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          {data.upcomingFollowUps.length === 0 ? (
            <p className="text-xs text-muted py-8 text-center">
              No scheduled follow-ups.
            </p>
          ) : (
            <div className="space-y-3">
              {data.upcomingFollowUps.slice(0, 4).map((f) => {
                const contactLabel = f.lead
                  ? `${f.lead.firstName} ${f.lead.lastName}`
                  : f.customer
                    ? f.customer.company
                    : f.title;
                const isOverdue = new Date(f.scheduledAt).getTime() < Date.now();
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-3 rounded-xl p-2 hover:bg-surface-soft/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="h-9 w-9 shrink-0">
                        <AvatarFallback>{getInitials(contactLabel)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">
                          {contactLabel}
                        </p>
                        <p className="text-[11px] text-muted truncate">{f.title}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <StatusBadge status={isOverdue ? "OVERDUE" : "UPCOMING"} />
                      <p className="text-[10px] text-muted">
                        {formatDateTime(f.scheduledAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title="Recent Activities"
          icon={<Activity className="w-4 h-4" />}
          action={
            <Link
              href="/activity"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          {data.recentActivities.length === 0 ? (
            <p className="text-xs text-muted py-8 text-center">
              No recent activity recorded.
            </p>
          ) : (
            <div className="space-y-3">
              {data.recentActivities.slice(0, 4).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 rounded-xl p-2 hover:bg-surface-soft/60 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-1 w-2.5 h-2.5 rounded-full bg-primary shrink-0" />
                    <p className="text-xs font-medium text-foreground line-clamp-2">
                      {act.summary}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted shrink-0">
                    {formatRelativeTime(act.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title="Team Performance"
          icon={<Trophy className="w-4 h-4" />}
          action={
            <Link
              href="/employees"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          {data.teamPerformance.length === 0 ? (
            <p className="text-xs text-muted py-8 text-center">
              No active employees yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 pt-1">
              {data.teamPerformance.map((member) => (
                <div
                  key={member.id}
                  className="clay-card-sm p-3 text-center space-y-1.5"
                >
                  <div className="relative mx-auto w-fit">
                    <Avatar className="h-11 w-11">
                      {member.avatarUrl ? (
                        <AvatarImage src={member.avatarUrl} alt={member.fullName} />
                      ) : null}
                      <AvatarFallback>{getInitials(member.fullName)}</AvatarFallback>
                    </Avatar>
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success ring-2 ring-surface" />
                  </div>
                  <p className="text-xs font-bold text-foreground truncate">
                    {member.fullName}
                  </p>
                  <p className="text-[11px] font-extrabold text-primary">
                    {formatCompactCurrency(member.revenue)}
                  </p>
                  <p className="text-[11px] font-bold text-success">
                    {member.growth >= 0 ? `+${member.growth}%` : `${member.growth}%`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>

      {/* Bottom Row 2: Recent Leads, Recent Deals, Pending Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <DashboardCard
          title="Recent Leads"
          icon={<Users className="w-4 h-4" />}
          action={
            <Link
              href="/leads"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="space-y-2.5">
            {data.recentLeads.map((lead) => (
              <Link
                key={lead.id}
                href={`/leads/${lead.id}`}
                className="flex items-center justify-between gap-3 rounded-xl p-2 hover:bg-surface-soft/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">
                    {lead.firstName} {lead.lastName}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    {lead.company || "Individual"} ·{" "}
                    {formatCurrency(lead.estimatedValue)}
                  </p>
                </div>
                <StatusBadge status={lead.status} />
              </Link>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard
          title="Recent Deals"
          icon={<Briefcase className="w-4 h-4" />}
          action={
            <Link
              href="/deals"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="space-y-2.5">
            {data.recentDeals.map((deal) => (
              <Link
                key={deal.id}
                href={`/deals/${deal.id}`}
                className="flex items-center justify-between gap-3 rounded-xl p-2 hover:bg-surface-soft/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">
                    {deal.title}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    {deal.customer?.company || "Pipeline Deal"} ·{" "}
                    {formatCurrency(deal.value)}
                  </p>
                </div>
                <StatusBadge status={deal.status} />
              </Link>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard
          title="Pending Tasks"
          icon={<CheckSquare className="w-4 h-4" />}
          action={
            <Link
              href="/tasks"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        >
          <div className="space-y-2.5">
            {data.pendingTasks.map((task) => (
              <Link
                key={task.id}
                href="/tasks"
                className="flex items-center justify-between gap-3 rounded-xl p-2 hover:bg-surface-soft/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">
                    {task.title}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    {task.assignedTo?.fullName || "Unassigned"}
                  </p>
                </div>
                <PriorityBadge priority={task.priority} />
              </Link>
            ))}
          </div>
        </DashboardCard>
      </div>
    </div>
  );
}
