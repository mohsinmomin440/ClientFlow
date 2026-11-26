import { CustomerType, LeadSource, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  buildAssigneeScopeWhere,
  requirePermission,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { escapeCsvCell } from "@/lib/utils/format";

export type DateRangePreset = "TODAY" | "7D" | "30D" | "90D" | "1Y" | "CUSTOM";

export interface DashboardQuery {
  range?: DateRangePreset;
  from?: string;
  to?: string;
}

export function resolveDateWindow(query: DashboardQuery) {
  const now = new Date();
  const range = query.range ?? "30D";
  let start = new Date(now);
  let end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (range === "CUSTOM" && query.from && query.to) {
    const parsedFrom = new Date(query.from);
    const parsedTo = new Date(query.to);
    if (!Number.isNaN(parsedFrom.getTime()) && !Number.isNaN(parsedTo.getTime())) {
      start = parsedFrom;
      start.setHours(0, 0, 0, 0);
      end = parsedTo;
      end.setHours(23, 59, 59, 999);
    }
  } else if (range === "TODAY") {
    start.setHours(0, 0, 0, 0);
  } else if (range === "7D") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (range === "90D") {
    start.setDate(start.getDate() - 89);
    start.setHours(0, 0, 0, 0);
  } else if (range === "1Y") {
    start.setFullYear(start.getFullYear() - 1);
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  }

  const durationMs = Math.max(24 * 60 * 60 * 1000, end.getTime() - start.getTime());
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);

  return { range, start, end, prevStart, prevEnd };
}

function pctChange(current: number, previous: number): number {
  if (previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function buildSparkline(dates: Date[], start: Date, end: Date, buckets = 7): number[] {
  const step = Math.max(1, (end.getTime() - start.getTime()) / buckets);
  const counts = Array.from({ length: buckets }, () => 0);
  for (const d of dates) {
    const idx = Math.min(
      buckets - 1,
      Math.max(0, Math.floor((d.getTime() - start.getTime()) / step))
    );
    counts[idx] += 1;
  }
  return counts;
}

export async function getDashboardData(
  ctx: TenantAuthContext,
  query: DashboardQuery = {}
) {
  const { range, start, end, prevStart, prevEnd } = resolveDateWindow(query);
  const orgId = ctx.organizationId;
  const leadScope = buildAssigneeScopeWhere(ctx, true);
  const dealScope: Prisma.DealWhereInput =
    ctx.role === "ADMIN"
      ? {}
      : ctx.role === "MANAGER"
        ? { OR: [{ assignedToId: { in: [ctx.employeeId ?? "__none__", ...ctx.managedEmployeeIds] } }, { assignedToId: null }] }
        : { assignedToId: ctx.employeeId ?? "__none__" };

  const [
    totalLeads,
    periodLeads,
    prevPeriodLeads,
    convertedLeads,
    totalCustomers,
    periodCustomers,
    prevPeriodCustomers,
    wonDealsAll,
    periodWonDeals,
    prevWonDeals,
    pendingFollowUps,
    prevPendingFollowUps,
    pipeline,
    allDealsForPipeline,
    recentLeads,
    upcomingFollowUps,
    recentActivities,
    recentDeals,
    pendingTasks,
    employees,
  ] = await Promise.all([
    prisma.lead.count({ where: { AND: [{ organizationId: orgId }, leadScope] } }),
    prisma.lead.findMany({
      where: {
        AND: [{ organizationId: orgId }, leadScope, { createdAt: { gte: start, lte: end } }],
      },
      select: { createdAt: true },
    }),
    prisma.lead.count({
      where: {
        AND: [{ organizationId: orgId }, leadScope, { createdAt: { gte: prevStart, lte: prevEnd } }],
      },
    }),
    prisma.lead.count({
      where: { AND: [{ organizationId: orgId }, leadScope, { status: "CONVERTED" }] },
    }),
    prisma.customer.count({ where: { organizationId: orgId } }),
    prisma.customer.findMany({
      where: { organizationId: orgId, createdAt: { gte: start, lte: end } },
      select: { createdAt: true },
    }),
    prisma.customer.count({
      where: { organizationId: orgId, createdAt: { gte: prevStart, lte: prevEnd } },
    }),
    prisma.deal.findMany({
      where: { AND: [{ organizationId: orgId }, dealScope, { status: "WON" }] },
      select: { value: true, closedAt: true, createdAt: true, assignedToId: true },
    }),
    prisma.deal.findMany({
      where: {
        AND: [
          { organizationId: orgId },
          dealScope,
          { status: "WON" },
          {
            OR: [
              { closedAt: { gte: start, lte: end } },
              { closedAt: null, createdAt: { gte: start, lte: end } },
            ],
          },
        ],
      },
      select: { value: true, closedAt: true, createdAt: true },
    }),
    prisma.deal.findMany({
      where: {
        AND: [
          { organizationId: orgId },
          dealScope,
          { status: "WON" },
          {
            OR: [
              { closedAt: { gte: prevStart, lte: prevEnd } },
              { closedAt: null, createdAt: { gte: prevStart, lte: prevEnd } },
            ],
          },
        ],
      },
      select: { value: true },
    }),
    prisma.followUp.count({
      where: {
        AND: [
          { organizationId: orgId },
          leadScope,
          { status: { in: ["SCHEDULED", "RESCHEDULED"] } },
        ],
      },
    }),
    prisma.followUp.count({
      where: {
        AND: [
          { organizationId: orgId },
          leadScope,
          { status: { in: ["SCHEDULED", "RESCHEDULED"] } },
          { createdAt: { gte: prevStart, lte: prevEnd } },
        ],
      },
    }),
    prisma.pipeline.findFirst({
      where: { organizationId: orgId, isDefault: true },
      include: { stages: { orderBy: { position: "asc" } } },
    }),
    prisma.deal.findMany({
      where: { AND: [{ organizationId: orgId }, dealScope] },
      select: { stageId: true, value: true, status: true },
    }),
    prisma.lead.findMany({
      where: { AND: [{ organizationId: orgId }, leadScope] },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.followUp.findMany({
      where: {
        AND: [
          { organizationId: orgId },
          leadScope,
          { status: { in: ["SCHEDULED", "RESCHEDULED"] } },
        ],
      },
      include: {
        lead: { select: { id: true, firstName: true, lastName: true } },
        customer: { select: { id: true, name: true, company: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 5,
    }),
    prisma.activityLog.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.deal.findMany({
      where: { AND: [{ organizationId: orgId }, dealScope] },
      include: {
        stage: { select: { name: true, color: true } },
        customer: { select: { company: true } },
        assignedTo: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.task.findMany({
      where: {
        AND: [
          { organizationId: orgId },
          leadScope,
          { status: { in: ["PENDING", "IN_PROGRESS"] } },
        ],
      },
      include: {
        assignedTo: { select: { fullName: true } },
      },
      orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
      take: 5,
    }),
    prisma.employee.findMany({
      where: { organizationId: orgId, status: "ACTIVE" },
      select: {
        id: true,
        fullName: true,
        jobTitle: true,
        department: true,
        avatarUrl: true,
        assignedDeals: {
          where: { status: "WON" },
          select: { value: true, closedAt: true, createdAt: true },
        },
        assignedLeads: {
          select: { id: true, status: true },
        },
      },
    }),
  ]);

  const totalRevenue = wonDealsAll.reduce((sum, d) => sum + Number(d.value), 0);
  const periodRevenue = periodWonDeals.reduce((sum, d) => sum + Number(d.value), 0);
  const prevRevenue = prevWonDeals.reduce((sum, d) => sum + Number(d.value), 0);
  const closedDealsCount = wonDealsAll.length;
  const conversionRate =
    totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0;

  // Build Revenue & Sales Overview series across window
  const bucketCount = range === "7D" || range === "TODAY" ? 7 : range === "1Y" ? 12 : 8;
  const stepMs = Math.max(1, (end.getTime() - start.getTime()) / bucketCount);
  const salesSeries = Array.from({ length: bucketCount }, (_, idx) => {
    const bStart = new Date(start.getTime() + idx * stepMs);
    const bEnd = new Date(start.getTime() + (idx + 1) * stepMs);
    const label =
      range === "1Y"
        ? bStart.toLocaleDateString("en-US", { month: "short" })
        : bStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });

    const revenue = periodWonDeals
      .filter((d) => {
        const dt = d.closedAt ?? d.createdAt;
        return dt.getTime() >= bStart.getTime() && dt.getTime() <= bEnd.getTime();
      })
      .reduce((sum, d) => sum + Number(d.value), 0);

    const leads = periodLeads.filter(
      (l) =>
        l.createdAt.getTime() >= bStart.getTime() &&
        l.createdAt.getTime() <= bEnd.getTime()
    ).length;

    return {
      label,
      revenue: Math.round(revenue),
      leads,
    };
  });

  // Pipeline summary
  const totalDealsInPipeline = Math.max(1, allDealsForPipeline.length);
  const pipelineSummary = (pipeline?.stages ?? [])
    .filter((s) => !s.isLost)
    .map((stage) => {
      const stageDeals = allDealsForPipeline.filter((d) => d.stageId === stage.id);
      const value = stageDeals.reduce((sum, d) => sum + Number(d.value), 0);
      return {
        id: stage.id,
        name: stage.name,
        color: stage.color,
        count: stageDeals.length,
        value,
        percentage: Math.round((stageDeals.length / totalDealsInPipeline) * 100),
      };
    });

  // Team Performance Leaderboard
  const teamPerformance = employees
    .map((emp) => {
      const revenue = emp.assignedDeals.reduce((sum, d) => sum + Number(d.value), 0);
      const periodEmpRev = emp.assignedDeals
        .filter((d) => (d.closedAt ?? d.createdAt) >= start)
        .reduce((sum, d) => sum + Number(d.value), 0);
      const prevEmpRev = emp.assignedDeals
        .filter((d) => {
          const dt = d.closedAt ?? d.createdAt;
          return dt >= prevStart && dt <= prevEnd;
        })
        .reduce((sum, d) => sum + Number(d.value), 0);

      return {
        id: emp.id,
        fullName: emp.fullName,
        jobTitle: emp.jobTitle,
        department: emp.department,
        avatarUrl: emp.avatarUrl,
        revenue,
        dealsWon: emp.assignedDeals.length,
        leadsCount: emp.assignedLeads.length,
        growth: pctChange(periodEmpRev, prevEmpRev),
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 4);

  return {
    range,
    windowLabel: `${start.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })} – ${end.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`,
    kpis: {
      totalLeads: {
        value: totalLeads,
        periodValue: periodLeads.length,
        change: pctChange(periodLeads.length, prevPeriodLeads),
        sparkline: buildSparkline(
          periodLeads.map((l) => l.createdAt),
          start,
          end
        ),
      },
      totalCustomers: {
        value: totalCustomers,
        periodValue: periodCustomers.length,
        change: pctChange(periodCustomers.length, prevPeriodCustomers),
        sparkline: buildSparkline(
          periodCustomers.map((c) => c.createdAt),
          start,
          end
        ),
      },
      totalRevenue: {
        value: totalRevenue,
        periodValue: periodRevenue,
        change: pctChange(periodRevenue, prevRevenue),
        sparkline: salesSeries.map((s) => s.revenue),
      },
      closedDeals: {
        value: closedDealsCount,
        periodValue: periodWonDeals.length,
        change: pctChange(periodWonDeals.length, prevWonDeals.length),
        sparkline: buildSparkline(
          periodWonDeals.map((d) => d.closedAt ?? d.createdAt),
          start,
          end
        ),
      },
      conversionRate: {
        value: conversionRate,
        convertedCount: convertedLeads,
      },
      pendingFollowUps: {
        value: pendingFollowUps,
        change: pctChange(pendingFollowUps, prevPendingFollowUps),
      },
    },
    salesSeries,
    pipelineSummary,
    recentLeads: recentLeads.map((l) => ({
      ...l,
      estimatedValue: Number(l.estimatedValue),
    })),
    upcomingFollowUps,
    recentActivities,
    recentDeals: recentDeals.map((d) => ({
      ...d,
      value: Number(d.value),
    })),
    pendingTasks,
    teamPerformance,
  };
}

export interface AnalyticsFilterInput {
  range?: DateRangePreset;
  from?: string;
  to?: string;
  employeeId?: string;
  teamId?: string;
  source?: LeadSource;
  stageId?: string;
  customerType?: CustomerType;
}

export async function getAnalyticsReport(
  ctx: TenantAuthContext,
  filters: AnalyticsFilterInput = {}
) {
  requirePermission(ctx, "analytics.view");

  const { start, end, range } = resolveDateWindow(filters);
  const orgId = ctx.organizationId;

  let teamEmployeeIds: string[] | undefined;
  if (filters.teamId) {
    const members = await prisma.teamMember.findMany({
      where: { organizationId: orgId, teamId: filters.teamId },
      select: { employeeId: true },
    });
    teamEmployeeIds = members.map((m) => m.employeeId);
  }

  const scopedEmployeeIds =
    ctx.role === "ADMIN"
      ? undefined
      : ctx.role === "MANAGER"
        ? [ctx.employeeId ?? "__none__", ...ctx.managedEmployeeIds]
        : [ctx.employeeId ?? "__none__"];

  const effectiveEmployeeFilter = filters.employeeId
    ? { assignedToId: filters.employeeId }
    : teamEmployeeIds
      ? { assignedToId: { in: teamEmployeeIds } }
      : scopedEmployeeIds
        ? { assignedToId: { in: scopedEmployeeIds } }
        : {};

  const [leads, customers, deals, followUps, employees, teams, stages] =
    await Promise.all([
      prisma.lead.findMany({
        where: {
          organizationId: orgId,
          createdAt: { gte: start, lte: end },
          ...(filters.source ? { source: filters.source } : {}),
          ...effectiveEmployeeFilter,
        },
        select: {
          id: true,
          source: true,
          status: true,
          estimatedValue: true,
          createdAt: true,
          assignedToId: true,
        },
      }),
      prisma.customer.findMany({
        where: {
          organizationId: orgId,
          ...(filters.customerType ? { customerType: filters.customerType } : {}),
          ...effectiveEmployeeFilter,
        },
        select: {
          id: true,
          customerType: true,
          createdAt: true,
        },
      }),
      prisma.deal.findMany({
        where: {
          organizationId: orgId,
          ...(filters.stageId ? { stageId: filters.stageId } : {}),
          ...effectiveEmployeeFilter,
        },
        include: {
          stage: { select: { id: true, name: true, color: true } },
          assignedTo: { select: { id: true, fullName: true } },
        },
      }),
      prisma.followUp.findMany({
        where: {
          organizationId: orgId,
          ...effectiveEmployeeFilter,
        },
        select: { id: true, status: true, type: true, scheduledAt: true },
      }),
      prisma.employee.findMany({
        where: { organizationId: orgId, status: "ACTIVE" },
        select: { id: true, fullName: true, department: true, jobTitle: true },
      }),
      prisma.team.findMany({
        where: { organizationId: orgId },
        include: { members: { select: { employeeId: true } } },
      }),
      prisma.pipelineStage.findMany({
        where: { organizationId: orgId },
        orderBy: { position: "asc" },
      }),
    ]);

  // 1. Lead Generation by Source
  const sourceCounts = new Map<string, number>();
  for (const lead of leads) {
    sourceCounts.set(lead.source, (sourceCounts.get(lead.source) ?? 0) + 1);
  }
  const leadsBySource = Array.from(sourceCounts.entries()).map(([source, count]) => ({
    source,
    label: source.replace("_", " "),
    count,
  }));

  // 2. Lead Conversion Funnel by Status
  const statusOrder = [
    "NEW",
    "CONTACTED",
    "QUALIFIED",
    "PROPOSAL",
    "NEGOTIATION",
    "CONVERTED",
    "LOST",
  ];
  const leadFunnel = statusOrder.map((status) => ({
    status,
    count: leads.filter((l) => l.status === status).length,
  }));

  // 3. Deal Status Distribution
  const dealStatusDistribution = [
    {
      name: "Open",
      count: deals.filter((d) => d.status === "OPEN").length,
      value: deals
        .filter((d) => d.status === "OPEN")
        .reduce((s, d) => s + Number(d.value), 0),
      color: "#448BFA",
    },
    {
      name: "Won",
      count: deals.filter((d) => d.status === "WON").length,
      value: deals
        .filter((d) => d.status === "WON")
        .reduce((s, d) => s + Number(d.value), 0),
      color: "#27C995",
    },
    {
      name: "Lost",
      count: deals.filter((d) => d.status === "LOST").length,
      value: deals
        .filter((d) => d.status === "LOST")
        .reduce((s, d) => s + Number(d.value), 0),
      color: "#ED6B7A",
    },
  ];

  // 4. Revenue Over Time (6 intervals across date window)
  const intervals = 6;
  const stepMs = Math.max(1, (end.getTime() - start.getTime()) / intervals);
  const revenueTimeline = Array.from({ length: intervals }, (_, idx) => {
    const bStart = new Date(start.getTime() + idx * stepMs);
    const bEnd = new Date(start.getTime() + (idx + 1) * stepMs);
    const wonInBucket = deals.filter((d) => {
      if (d.status !== "WON") return false;
      const dt = d.closedAt ?? d.createdAt;
      return dt >= bStart && dt <= bEnd;
    });
    const leadsInBucket = leads.filter(
      (l) => l.createdAt >= bStart && l.createdAt <= bEnd
    );
    return {
      period: bStart.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      revenue: wonInBucket.reduce((s, d) => s + Number(d.value), 0),
      dealsWon: wonInBucket.length,
      newLeads: leadsInBucket.length,
    };
  });

  // 5. Employee Performance
  const employeePerformance = employees.map((emp) => {
    const empLeads = leads.filter((l) => l.assignedToId === emp.id);
    const empDeals = deals.filter((d) => d.assignedToId === emp.id);
    const wonDeals = empDeals.filter((d) => d.status === "WON");
    const revenue = wonDeals.reduce((s, d) => s + Number(d.value), 0);
    return {
      id: emp.id,
      name: emp.fullName,
      department: emp.department,
      leadsCount: empLeads.length,
      convertedCount: empLeads.filter((l) => l.status === "CONVERTED").length,
      dealsCount: empDeals.length,
      wonDeals: wonDeals.length,
      revenue,
    };
  });

  // 6. Team Performance
  const teamPerformance = teams.map((team) => {
    const memberIds = new Set(team.members.map((m) => m.employeeId));
    const teamDeals = deals.filter(
      (d) => d.assignedToId && memberIds.has(d.assignedToId)
    );
    const won = teamDeals.filter((d) => d.status === "WON");
    const teamLeads = leads.filter(
      (l) => l.assignedToId && memberIds.has(l.assignedToId)
    );
    return {
      id: team.id,
      name: team.name,
      membersCount: memberIds.size,
      leadsCount: teamLeads.length,
      wonDeals: won.length,
      revenue: won.reduce((s, d) => s + Number(d.value), 0),
    };
  });

  // 7. Customer Growth by Type
  const customerByType = (
    ["ENTERPRISE", "MID_MARKET", "SMB", "STARTUP", "INDIVIDUAL"] as const
  ).map((type) => ({
    type,
    count: customers.filter((c) => c.customerType === type).length,
  }));

  // 8. Follow-up Completion
  const completedFollowUps = followUps.filter((f) => f.status === "COMPLETED").length;
  const scheduledFollowUps = followUps.filter(
    (f) => f.status === "SCHEDULED" || f.status === "RESCHEDULED"
  ).length;
  const overdueFollowUps = followUps.filter(
    (f) =>
      (f.status === "SCHEDULED" || f.status === "RESCHEDULED") &&
      f.scheduledAt < new Date()
  ).length;

  return {
    range,
    summary: {
      totalLeads: leads.length,
      convertedLeads: leads.filter((l) => l.status === "CONVERTED").length,
      totalCustomers: customers.length,
      totalDeals: deals.length,
      wonRevenue: dealStatusDistribution[1].value,
      pipelineValue: dealStatusDistribution[0].value,
      followUpCompletionRate:
        followUps.length > 0
          ? Math.round((completedFollowUps / followUps.length) * 100)
          : 0,
      completedFollowUps,
      scheduledFollowUps,
      overdueFollowUps,
    },
    leadsBySource,
    leadFunnel,
    dealStatusDistribution,
    revenueTimeline,
    employeePerformance,
    teamPerformance,
    customerByType,
    filterOptions: {
      employees,
      teams: teams.map((t) => ({ id: t.id, name: t.name })),
      stages: stages.map((s) => ({ id: s.id, name: s.name })),
    },
  };
}

export async function exportAnalyticsCsv(
  ctx: TenantAuthContext,
  filters: AnalyticsFilterInput = {}
) {
  requirePermission(ctx, "analytics.view");
  requirePermission(ctx, "reports.export");

  const report = await getAnalyticsReport(ctx, filters);
  const headers = [
    "Employee",
    "Department",
    "Leads Assigned",
    "Leads Converted",
    "Total Deals",
    "Deals Won",
    "Won Revenue ($)",
  ];
  const rows = report.employeePerformance.map((e) => [
    e.name,
    e.department,
    e.leadsCount,
    e.convertedCount,
    e.dealsCount,
    e.wonDeals,
    e.revenue,
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}
