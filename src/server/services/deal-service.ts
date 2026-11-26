import { DealStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  canAccessScopedRecord,
  requirePermission,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import { recordActivityLog } from "@/server/services/activity-service";
import { notifyEmployeeIfLinked } from "@/server/services/notification-service";

export interface DealListFilters {
  search?: string;
  status?: DealStatus;
  stageId?: string;
  assignedToId?: string;
  page?: number;
  pageSize?: number;
}

function dealScopeWhere(ctx: TenantAuthContext): Prisma.DealWhereInput {
  if (ctx.role === "ADMIN") return {};
  if (!ctx.employeeId) return { id: "__none__" };
  if (ctx.role === "MANAGER") {
    return {
      OR: [
        { assignedToId: { in: [ctx.employeeId, ...ctx.managedEmployeeIds] } },
        { assignedToId: null },
      ],
    };
  }
  return { assignedToId: ctx.employeeId };
}

export async function getPipelineBoard(
  ctx: TenantAuthContext,
  pipelineId?: string
) {
  requirePermission(ctx, "deals.view");

  const pipeline = await prisma.pipeline.findFirst({
    where: {
      organizationId: ctx.organizationId,
      ...(pipelineId ? { id: pipelineId } : { isDefault: true }),
    },
    include: {
      stages: {
        orderBy: { position: "asc" },
      },
    },
  });

  if (!pipeline) {
    throw new NotFoundError("Sales pipeline not found");
  }

  const deals = await prisma.deal.findMany({
    where: {
      AND: [
        { organizationId: ctx.organizationId, pipelineId: pipeline.id },
        dealScopeWhere(ctx),
      ],
    },
    include: {
      customer: { select: { id: true, name: true, company: true } },
      lead: { select: { id: true, firstName: true, lastName: true } },
      assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
      stage: { select: { id: true, name: true, color: true, isWon: true, isLost: true } },
    },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
  });

  const formattedDeals = deals.map((d) => ({
    ...d,
    value: Number(d.value),
  }));

  const openDeals = formattedDeals.filter((d) => d.status === "OPEN");
  const wonDeals = formattedDeals.filter((d) => d.status === "WON");
  const lostDeals = formattedDeals.filter((d) => d.status === "LOST");

  const totalPipelineValue = openDeals.reduce((acc, d) => acc + d.value, 0);
  const weightedPipelineValue = openDeals.reduce(
    (acc, d) => acc + (d.value * d.probability) / 100,
    0
  );
  const wonRevenue = wonDeals.reduce((acc, d) => acc + d.value, 0);
  const closedCount = wonDeals.length + lostDeals.length;
  const conversionRate =
    closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;
  const averageDealValue =
    formattedDeals.length > 0
      ? Math.round(
          formattedDeals.reduce((acc, d) => acc + d.value, 0) /
            formattedDeals.length
        )
      : 0;

  const stagesWithDeals = pipeline.stages.map((stage) => {
    const stageDeals = formattedDeals.filter((d) => d.stageId === stage.id);
    const stageValue = stageDeals.reduce((acc, d) => acc + d.value, 0);
    return {
      ...stage,
      deals: stageDeals,
      totalValue: stageValue,
      count: stageDeals.length,
    };
  });

  return {
    pipeline,
    stages: stagesWithDeals,
    analytics: {
      totalPipelineValue,
      weightedPipelineValue: Math.round(weightedPipelineValue),
      wonDealsCount: wonDeals.length,
      lostDealsCount: lostDeals.length,
      wonRevenue,
      conversionRate,
      averageDealValue,
      revenueByStage: stagesWithDeals.map((s) => ({
        stageId: s.id,
        name: s.name,
        color: s.color,
        count: s.count,
        value: s.totalValue,
      })),
    },
  };
}

export async function listDeals(
  ctx: TenantAuthContext,
  filters: DealListFilters = {}
) {
  requirePermission(ctx, "deals.view");

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));

  const where: Prisma.DealWhereInput = {
    AND: [
      { organizationId: ctx.organizationId },
      dealScopeWhere(ctx),
      filters.status ? { status: filters.status } : {},
      filters.stageId ? { stageId: filters.stageId } : {},
      filters.assignedToId ? { assignedToId: filters.assignedToId } : {},
      filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: "insensitive" } },
              {
                customer: {
                  company: { contains: filters.search, mode: "insensitive" },
                },
              },
            ],
          }
        : {},
    ],
  };

  const [items, total] = await Promise.all([
    prisma.deal.findMany({
      where,
      include: {
        stage: { select: { id: true, name: true, color: true, isWon: true, isLost: true } },
        customer: { select: { id: true, name: true, company: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
        assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.deal.count({ where }),
  ]);

  return {
    items: items.map((d) => ({ ...d, value: Number(d.value) })),
    total,
    page,
    pageSize,
  };
}

export async function getDealById(ctx: TenantAuthContext, dealId: string) {
  requirePermission(ctx, "deals.view");

  const deal = await prisma.deal.findFirst({
    where: { id: dealId, organizationId: ctx.organizationId },
    include: {
      pipeline: { include: { stages: { orderBy: { position: "asc" } } } },
      stage: true,
      customer: { select: { id: true, name: true, company: true, email: true } },
      lead: { select: { id: true, firstName: true, lastName: true, email: true } },
      assignedTo: { select: { id: true, fullName: true, email: true, jobTitle: true } },
      activities: {
        include: { actor: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
      tasks: {
        include: { assignedTo: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!deal) throw new NotFoundError("Deal not found");
  if (!canAccessScopedRecord(ctx, deal)) {
    throw new ForbiddenError("You do not have access to this deal");
  }

  return { ...deal, value: Number(deal.value) };
}

export async function createDeal(
  ctx: TenantAuthContext,
  data: {
    title: string;
    value: number;
    currency?: string;
    customerId?: string | null;
    leadId?: string | null;
    assignedToId?: string | null;
    pipelineId?: string;
    stageId?: string;
    probability?: number;
    expectedCloseDate?: string | null;
    description?: string;
    notes?: string;
  }
) {
  requirePermission(ctx, "deals.create");

  if (data.customerId) {
    const cust = await prisma.customer.findFirst({
      where: { id: data.customerId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!cust) throw new NotFoundError("Customer not found in organization");
  }
  if (data.leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: data.leadId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!lead) throw new NotFoundError("Lead not found in organization");
  }
  if (data.assignedToId) {
    const emp = await prisma.employee.findFirst({
      where: { id: data.assignedToId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundError("Employee not found in organization");
  }

  const pipeline = await prisma.pipeline.findFirst({
    where: {
      organizationId: ctx.organizationId,
      ...(data.pipelineId ? { id: data.pipelineId } : { isDefault: true }),
    },
    include: { stages: { orderBy: { position: "asc" } } },
  });
  if (!pipeline || pipeline.stages.length === 0) {
    throw new NotFoundError("Default sales pipeline not configured");
  }

  const targetStage =
    (data.stageId
      ? pipeline.stages.find((s) => s.id === data.stageId)
      : pipeline.stages[0]) ?? pipeline.stages[0];

  const status: DealStatus = targetStage.isWon
    ? "WON"
    : targetStage.isLost
      ? "LOST"
      : "OPEN";

  const deal = await prisma.$transaction(async (tx) => {
    const created = await tx.deal.create({
      data: {
        organizationId: ctx.organizationId,
        title: data.title,
        value: data.value,
        currency: data.currency || "USD",
        customerId: data.customerId || null,
        leadId: data.leadId || null,
        assignedToId: data.assignedToId ?? ctx.employeeId ?? null,
        pipelineId: pipeline.id,
        stageId: targetStage.id,
        probability: data.probability ?? targetStage.probability,
        expectedCloseDate: data.expectedCloseDate
          ? new Date(data.expectedCloseDate)
          : null,
        closedAt: status !== "OPEN" ? new Date() : null,
        status,
        description: data.description || null,
        notes: data.notes || null,
      },
      include: {
        stage: true,
        customer: { select: { id: true, name: true, company: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    await tx.dealActivity.create({
      data: {
        organizationId: ctx.organizationId,
        dealId: created.id,
        actorId: ctx.employeeId,
        type: "CREATED",
        description: `Deal created in ${targetStage.name}`,
        toStageId: targetStage.id,
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "deal.create",
      entityType: "Deal",
      entityId: created.id,
      summary: `Created deal "${created.title}" ($${data.value.toLocaleString()})`,
      tx,
    });

    await notifyEmployeeIfLinked({
      organizationId: ctx.organizationId,
      employeeId: created.assignedToId,
      type: "DEAL_STAGE_CHANGED",
      title: `Deal Assigned: ${created.title}`,
      message: `${ctx.userName} created deal "${created.title}" in ${targetStage.name}.`,
      link: `/deals/${created.id}`,
      excludeUserId: ctx.userId,
      tx,
    });

    return created;
  });

  return { ...deal, value: Number(deal.value) };
}

export async function updateDeal(
  ctx: TenantAuthContext,
  dealId: string,
  data: Partial<{
    title: string;
    value: number;
    currency?: string;
    customerId?: string | null;
    leadId?: string | null;
    assignedToId?: string | null;
    stageId?: string;
    probability?: number;
    expectedCloseDate?: string | null;
    status?: DealStatus;
    description?: string;
    notes?: string;
  }>
) {
  requirePermission(ctx, "deals.update");

  const existing = await prisma.deal.findFirst({
    where: { id: dealId, organizationId: ctx.organizationId },
    include: { stage: true },
  });
  if (!existing) throw new NotFoundError("Deal not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have permission to update this deal");
  }

  let nextStageId = existing.stageId;
  let nextStatus = data.status ?? existing.status;
  let nextProb = data.probability ?? existing.probability;
  let nextClosedAt = existing.closedAt;

  if (data.stageId && data.stageId !== existing.stageId) {
    const targetStage = await prisma.pipelineStage.findFirst({
      where: {
        id: data.stageId,
        organizationId: ctx.organizationId,
        pipelineId: existing.pipelineId,
      },
    });
    if (!targetStage) throw new NotFoundError("Target pipeline stage not found");
    nextStageId = targetStage.id;
    nextProb = data.probability ?? targetStage.probability;
    if (targetStage.isWon) {
      nextStatus = "WON";
      nextClosedAt = new Date();
    } else if (targetStage.isLost) {
      nextStatus = "LOST";
      nextClosedAt = new Date();
    } else {
      nextStatus = "OPEN";
      nextClosedAt = null;
    }
  } else if (data.status && data.status !== existing.status) {
    if (data.status === "WON" || data.status === "LOST") {
      const outcomeStage = await prisma.pipelineStage.findFirst({
        where: {
          pipelineId: existing.pipelineId,
          organizationId: ctx.organizationId,
          ...(data.status === "WON" ? { isWon: true } : { isLost: true }),
        },
      });
      if (outcomeStage) {
        nextStageId = outcomeStage.id;
        nextProb = outcomeStage.probability;
      }
      nextClosedAt = new Date();
    } else {
      nextClosedAt = null;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const deal = await tx.deal.update({
      where: { id: dealId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.value !== undefined ? { value: data.value } : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
        ...(data.customerId !== undefined ? { customerId: data.customerId || null } : {}),
        ...(data.leadId !== undefined ? { leadId: data.leadId || null } : {}),
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId || null } : {}),
        ...(data.expectedCloseDate !== undefined
          ? { expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate) : null }
          : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
        stageId: nextStageId,
        status: nextStatus,
        probability: nextProb,
        closedAt: nextClosedAt,
      },
      include: {
        stage: true,
        customer: { select: { id: true, name: true, company: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    if (nextStageId !== existing.stageId || nextStatus !== existing.status) {
      await tx.dealActivity.create({
        data: {
          organizationId: ctx.organizationId,
          dealId: deal.id,
          actorId: ctx.employeeId,
          type: nextStatus === "WON" ? "WON" : nextStatus === "LOST" ? "LOST" : "STAGE_CHANGED",
          description: `Moved to ${deal.stage.name} (${nextStatus})`,
          fromStageId: existing.stageId,
          toStageId: nextStageId,
        },
      });
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: nextStatus === "WON" ? "deal.won" : "deal.update",
      entityType: "Deal",
      entityId: deal.id,
      summary: `Updated deal "${deal.title}" (${deal.stage.name})`,
      tx,
    });

    return deal;
  });

  return { ...updated, value: Number(updated.value) };
}

export async function moveDealStage(
  ctx: TenantAuthContext,
  dealId: string,
  input: { stageId: string; position?: number }
) {
  requirePermission(ctx, "deals.update");

  const existing = await prisma.deal.findFirst({
    where: { id: dealId, organizationId: ctx.organizationId },
    include: { stage: true },
  });
  if (!existing) throw new NotFoundError("Deal not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have permission to move this deal");
  }

  const targetStage = await prisma.pipelineStage.findFirst({
    where: {
      id: input.stageId,
      organizationId: ctx.organizationId,
      pipelineId: existing.pipelineId,
    },
  });
  if (!targetStage) throw new NotFoundError("Target stage not found");

  const status: DealStatus = targetStage.isWon
    ? "WON"
    : targetStage.isLost
      ? "LOST"
      : "OPEN";

  const updated = await prisma.$transaction(async (tx) => {
    const deal = await tx.deal.update({
      where: { id: dealId },
      data: {
        stageId: targetStage.id,
        probability: targetStage.probability,
        status,
        closedAt: status === "OPEN" ? null : new Date(),
        ...(input.position !== undefined ? { position: input.position } : {}),
      },
      include: {
        stage: true,
        customer: { select: { id: true, name: true, company: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    if (existing.stageId !== targetStage.id) {
      await tx.dealActivity.create({
        data: {
          organizationId: ctx.organizationId,
          dealId: deal.id,
          actorId: ctx.employeeId,
          type: status === "WON" ? "WON" : status === "LOST" ? "LOST" : "STAGE_CHANGED",
          description: `Moved from ${existing.stage.name} to ${targetStage.name}`,
          fromStageId: existing.stageId,
          toStageId: targetStage.id,
        },
      });

      await recordActivityLog({
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        actorName: ctx.userName,
        action: status === "WON" ? "deal.won" : "deal.stage_changed",
        entityType: "Deal",
        entityId: deal.id,
        summary: `Deal "${deal.title}" moved to ${targetStage.name}`,
        tx,
      });

      await notifyEmployeeIfLinked({
        organizationId: ctx.organizationId,
        employeeId: deal.assignedToId,
        type: "DEAL_STAGE_CHANGED",
        title: `Deal Stage Updated: ${deal.title}`,
        message: `${ctx.userName} moved "${deal.title}" to ${targetStage.name}.`,
        link: `/deals/${deal.id}`,
        excludeUserId: ctx.userId,
        tx,
      });
    }

    return deal;
  });

  return { ...updated, value: Number(updated.value) };
}

export async function deleteDeal(ctx: TenantAuthContext, dealId: string) {
  requirePermission(ctx, "deals.delete");

  const existing = await prisma.deal.findFirst({
    where: { id: dealId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Deal not found");

  await prisma.$transaction(async (tx) => {
    await tx.deal.delete({ where: { id: dealId } });
    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "deal.delete",
      entityType: "Deal",
      entityId: dealId,
      summary: `Deleted deal "${existing.title}"`,
      tx,
    });
  });

  return { deleted: true };
}
