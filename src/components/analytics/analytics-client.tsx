"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Printer } from "lucide-react";
import { LEAD_SOURCES } from "@/lib/validations/lead";
import { CUSTOMER_TYPES } from "@/lib/validations/customer";
import { PageHeader } from "@/components/shared/page-header";
import { ChartCard } from "@/components/shared/dashboard-card";
import { DateRangePicker } from "@/components/shared/date-range-picker";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { Button } from "@/components/ui/button";
import { formatCompactCurrency, formatCurrency } from "@/lib/utils/format";
import type { DateRangePreset } from "@/server/services/analytics-service";

interface AnalyticsReportData {
  range: DateRangePreset;
  summary: {
    totalLeads: number;
    convertedLeads: number;
    totalCustomers: number;
    totalDeals: number;
    wonRevenue: number;
    pipelineValue: number;
    followUpCompletionRate: number;
    completedFollowUps: number;
    scheduledFollowUps: number;
    overdueFollowUps: number;
  };
  leadsBySource: { source: string; label: string; count: number }[];
  leadFunnel: { status: string; count: number }[];
  dealStatusDistribution: {
    name: string;
    count: number;
    value: number;
    color: string;
  }[];
  revenueTimeline: {
    period: string;
    revenue: number;
    dealsWon: number;
    newLeads: number;
  }[];
  employeePerformance: {
    id: string;
    name: string;
    department: string;
    leadsCount: number;
    convertedCount: number;
    dealsCount: number;
    wonDeals: number;
    revenue: number;
  }[];
  teamPerformance: {
    id: string;
    name: string;
    membersCount: number;
    leadsCount: number;
    wonDeals: number;
    revenue: number;
  }[];
  customerByType: { type: string; count: number }[];
  filterOptions: {
    employees: { id: string; fullName: string }[];
    teams: { id: string; name: string }[];
    stages: { id: string; name: string }[];
  };
}

const PIE_COLORS = [
  "#7054E8",
  "#448BFA",
  "#27C995",
  "#F5A35B",
  "#ED6B7A",
  "#38BDF8",
  "#9279FF",
];

export function AnalyticsClient({
  initialReport,
  canExport,
}: {
  initialReport: AnalyticsReportData;
  canExport: boolean;
}) {
  const [report, setReport] =
    React.useState<AnalyticsReportData>(initialReport);
  const [mounted, setMounted] = React.useState(false);

  const [range, setRange] = React.useState<DateRangePreset>(initialReport.range);
  const [from, setFrom] = React.useState<string | undefined>();
  const [to, setTo] = React.useState<string | undefined>();
  const [employeeId, setEmployeeId] = React.useState("");
  const [teamId, setTeamId] = React.useState("");
  const [source, setSource] = React.useState("");
  const [stageId, setStageId] = React.useState("");
  const [customerType, setCustomerType] = React.useState("");

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const queryParams = React.useMemo(() => {
    const p = new URLSearchParams({ range });
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (employeeId) p.set("employeeId", employeeId);
    if (teamId) p.set("teamId", teamId);
    if (source) p.set("source", source);
    if (stageId) p.set("stageId", stageId);
    if (customerType) p.set("customerType", customerType);
    return p;
  }, [range, from, to, employeeId, teamId, source, stageId, customerType]);

  React.useEffect(() => {
    if (range === "CUSTOM" && (!from || !to)) return;
    let cancelled = false;
    fetch(`/api/analytics?${queryParams.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json.success) {
          setReport(json.data);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [queryParams, range, from, to]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reporting"
        description="Real-time PostgreSQL intelligence across leads, revenue, team velocity, and follow-up compliance."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </Button>
            {canExport && (
              <Button asChild>
                <a href={`/api/analytics?${queryParams.toString()}&format=csv`}>
                  <Download className="w-4 h-4" />
                  Export CSV
                </a>
              </Button>
            )}
          </div>
        }
      />

      {/* Filter Toolbar */}
      <div className="clay-card-sm p-4 flex flex-wrap items-center gap-3 no-print">
        <DateRangePicker
          range={range}
          from={from}
          to={to}
          onChange={(next) => {
            setRange(next.range);
            setFrom(next.from);
            setTo(next.to);
          }}
        />
        <FilterDropdown
          value={employeeId}
          onValueChange={setEmployeeId}
          placeholder="Employee"
          allLabel="All Employees"
          options={report.filterOptions.employees.map((e) => ({
            label: e.fullName,
            value: e.id,
          }))}
        />
        <FilterDropdown
          value={teamId}
          onValueChange={setTeamId}
          placeholder="Team"
          allLabel="All Teams"
          options={report.filterOptions.teams.map((t) => ({
            label: t.name,
            value: t.id,
          }))}
        />
        <FilterDropdown
          value={source}
          onValueChange={setSource}
          placeholder="Lead Source"
          allLabel="All Sources"
          options={LEAD_SOURCES.map((s) => ({
            label: s.replace(/_/g, " "),
            value: s,
          }))}
        />
        <FilterDropdown
          value={stageId}
          onValueChange={setStageId}
          placeholder="Deal Stage"
          allLabel="All Stages"
          options={report.filterOptions.stages.map((s) => ({
            label: s.name,
            value: s.id,
          }))}
        />
        <FilterDropdown
          value={customerType}
          onValueChange={setCustomerType}
          placeholder="Customer Type"
          allLabel="All Segments"
          options={CUSTOMER_TYPES.map((c) => ({
            label: c.replace("_", " "),
            value: c,
          }))}
        />
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="clay-card-sm p-4">
          <p className="text-[11px] font-semibold text-muted">Leads Generated</p>
          <p className="text-xl font-extrabold text-foreground mt-1">
            {report.summary.totalLeads}
          </p>
        </div>
        <div className="clay-card-sm p-4">
          <p className="text-[11px] font-semibold text-muted">Converted Leads</p>
          <p className="text-xl font-extrabold text-success mt-1">
            {report.summary.convertedLeads}
          </p>
        </div>
        <div className="clay-card-sm p-4">
          <p className="text-[11px] font-semibold text-muted">Won Revenue</p>
          <p className="text-xl font-extrabold text-primary mt-1">
            {formatCompactCurrency(report.summary.wonRevenue)}
          </p>
        </div>
        <div className="clay-card-sm p-4">
          <p className="text-[11px] font-semibold text-muted">Open Pipeline</p>
          <p className="text-xl font-extrabold text-secondary mt-1">
            {formatCompactCurrency(report.summary.pipelineValue)}
          </p>
        </div>
        <div className="clay-card-sm p-4">
          <p className="text-[11px] font-semibold text-muted">Total Customers</p>
          <p className="text-xl font-extrabold text-foreground mt-1">
            {report.summary.totalCustomers}
          </p>
        </div>
        <div className="clay-card-sm p-4">
          <p className="text-[11px] font-semibold text-muted">
            Follow-up Completion
          </p>
          <p className="text-xl font-extrabold text-success mt-1">
            {report.summary.followUpCompletionRate}%
          </p>
        </div>
      </div>

      {mounted && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard title="Revenue Performance" subtitle="Won deal revenue over time">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.revenueTimeline}>
                  <defs>
                    <linearGradient id="analyticsRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7054E8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#7054E8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(129,137,165,0.16)" />
                  <XAxis dataKey="period" tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v))} />
                  <Tooltip formatter={(val: unknown) => formatCurrency(Number(val))} />
                  <Area type="monotone" dataKey="revenue" stroke="#7054E8" strokeWidth={3} fill="url(#analyticsRev)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Lead Generation Velocity" subtitle="New leads vs closed deals">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report.revenueTimeline}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(129,137,165,0.16)" />
                  <XAxis dataKey="period" tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="newLeads" name="New Leads" stroke="#448BFA" strokeWidth={3} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="dealsWon" name="Deals Won" stroke="#27C995" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Lead Conversion Funnel" subtitle="Prospect volume across lifecycle stages">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.leadFunnel}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(129,137,165,0.16)" />
                  <XAxis dataKey="status" tick={{ fill: "#8189A5", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Leads" fill="#448BFA" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Deal Status & Lead Sources" subtitle="Deal outcomes & attribution breakdown">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.dealStatusDistribution}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={4}
                  >
                    {report.dealStatusDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>

              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.leadsBySource}
                    dataKey="count"
                    nameKey="label"
                    outerRadius={75}
                  >
                    {report.leadsBySource.map((entry, idx) => (
                      <Cell
                        key={entry.source}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Employee Revenue Performance" subtitle="Won revenue per sales representative">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.employeePerformance}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(129,137,165,0.16)" />
                  <XAxis dataKey="name" tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v))} />
                  <Tooltip formatter={(val: unknown) => formatCurrency(Number(val))} />
                  <Bar dataKey="revenue" name="Won Revenue" fill="#7054E8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Customer Segments & Team Output" subtitle="Customer distribution by tier">
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.customerByType}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(129,137,165,0.16)" />
                  <XAxis dataKey="type" tick={{ fill: "#8189A5", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#8189A5", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Customers" fill="#27C995" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      )}
    </div>
  );
}
