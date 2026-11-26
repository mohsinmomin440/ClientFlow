import { FollowUpStatus, FollowUpType, Prisma, Priority } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  buildAssigneeScopeWhere,
  canAccessScopedRecord,
  requirePermission,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import { recordActivityLog } from "@/server/services/activity-service";
import { notifyEmployeeIfLinked } from "@/server/services/notification-service";

export type FollowUpCategory = "ALL" | "UPCOMING" | "DUE" | "OVERDUE" | "COMPLETED";

export interface FollowUpFilters {
  category?: FollowUpCategory;
  type?: FollowUpType;
  search?: string;
}

export async function listFollowUps(
  ctx: TenantAuthContext,
  filters: FollowUpFilters = {}
) {
  requirePermission(ctx, "tasks.view");

  const now = new Date();
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const scopeWhere = buildAssigneeScopeWhere(ctx, true);
  let categoryWhere: Prisma.FollowUpWhereInput = {};

  switch (filters.category) {
    case "OVERDUE":
      categoryWhere = {
        status: { in: ["SCHEDULED", "RESCHEDULED"] },
        scheduledAt: { lt: now },
      };
      break;
    case "DUE":
      categoryWhere = {
        status: { in: ["SCHEDULED", "RESCHEDULED"] },
        scheduledAt: { gte: now, lte: todayEnd },
      };
      break;
    case "UPCOMING":
      categoryWhere = {
        status: { in: ["SCHEDULED", "RESCHEDULED"] },
        scheduledAt: { gt: todayEnd },
      };
      break;
    case "COMPLETED":
      categoryWhere = { status: "COMPLETED" };
      break;
    default:
      categoryWhere = {};
  }

  const items = await prisma.followUp.findMany({
    where: {
      AND: [
        { organizationId: ctx.organizationId },
        scopeWhere,
        categoryWhere,
        filters.type ? { type: filters.type } : {},
        filters.search
          ? {
              OR: [
                { title: { contains: filters.search, mode: "insensitive" } },
                { notes: { contains: filters.search, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    include: {
      assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
      lead: { select: { id: true, firstName: true, lastName: true, company: true } },
      customer: { select: { id: true, name: true, company: true } },
    },
    orderBy: { scheduledAt: "asc" },
  });

  return items.map((item) => {
    let reminderCategory: "OVERDUE" | "DUE" | "UPCOMING" | "COMPLETED" | "CANCELLED" =
      "UPCOMING";
    if (item.status === "COMPLETED") reminderCategory = "COMPLETED";
    else if (item.status === "CANCELLED") reminderCategory = "CANCELLED";
    else if (item.scheduledAt.getTime() < now.getTime()) reminderCategory = "OVERDUE";
    else if (item.scheduledAt.getTime() <= todayEnd.getTime()) reminderCategory = "DUE";

    return {
      ...item,
      reminderCategory,
    };
  });
}

export async function createFollowUp(
  ctx: TenantAuthContext,
  data: {
    title: string;
    type: FollowUpType;
    status: FollowUpStatus;
    priority: Priority;
    scheduledAt: string;
    notes?: string;
    leadId?: string | null;
    customerId?: string | null;
    assignedToId?: string | null;
  }
) {
  requirePermission(ctx, "tasks.create");

  if (data.leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: data.leadId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!lead) throw new NotFoundError("Lead not found in organization");
  }
  if (data.customerId) {
    const cust = await prisma.customer.findFirst({
      where: { id: data.customerId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!cust) throw new NotFoundError("Customer not found in organization");
  }

  return prisma.$transaction(async (tx) => {
    const followUp = await tx.followUp.create({
      data: {
        organizationId: ctx.organizationId,
        title: data.title,
        type: data.type,
        status: data.status,
        priority: data.priority,
        scheduledAt: new Date(data.scheduledAt),
        completedAt: data.status === "COMPLETED" ? new Date() : null,
        notes: data.notes || null,
        leadId: data.leadId || null,
        customerId: data.customerId || null,
        assignedToId: data.assignedToId ?? ctx.employeeId ?? null,
        createdById: ctx.employeeId,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
        customer: { select: { id: true, name: true, company: true } },
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "followup.schedule",
      entityType: "FollowUp",
      entityId: followUp.id,
      summary: `Scheduled ${followUp.type.replace("_", " ").toLowerCase()} follow-up: ${followUp.title}`,
      tx,
    });

    await notifyEmployeeIfLinked({
      organizationId: ctx.organizationId,
      employeeId: followUp.assignedToId,
      type: "FOLLOWUP_REMINDER",
      title: `Follow-up Scheduled: ${followUp.title}`,
      message: `${ctx.userName} scheduled a follow-up for ${followUp.scheduledAt.toLocaleString()}.`,
      link: "/follow-ups",
      excludeUserId: ctx.userId,
      tx,
    });

    return followUp;
  });
}

export async function updateFollowUp(
  ctx: TenantAuthContext,
  followUpId: string,
  data: Partial<{
    title: string;
    type: FollowUpType;
    status: FollowUpStatus;
    priority: Priority;
    scheduledAt: string;
    notes?: string;
    leadId?: string | null;
    customerId?: string | null;
    assignedToId?: string | null;
  }>
) {
  requirePermission(ctx, "tasks.update");

  const existing = await prisma.followUp.findFirst({
    where: { id: followUpId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Follow-up not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have permission to update this follow-up");
  }

  const nextStatus = data.status ?? existing.status;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.followUp.update({
      where: { id: followUpId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.scheduledAt !== undefined
          ? {
              scheduledAt: new Date(data.scheduledAt),
              reminderSent: false,
            }
          : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
        ...(data.leadId !== undefined ? { leadId: data.leadId || null } : {}),
        ...(data.customerId !== undefined ? { customerId: data.customerId || null } : {}),
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId } : {}),
        ...(data.status !== undefined
          ? { completedAt: nextStatus === "COMPLETED" ? new Date() : null }
          : {}),
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
        customer: { select: { id: true, name: true, company: true } },
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "followup.update",
      entityType: "FollowUp",
      entityId: updated.id,
      summary: `Updated follow-up "${updated.title}" (${updated.status})`,
      tx,
    });

    return updated;
  });
}

export async function deleteFollowUp(ctx: TenantAuthContext, followUpId: string) {
  requirePermission(ctx, "tasks.delete");
  const existing = await prisma.followUp.findFirst({
    where: { id: followUpId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Follow-up not found");

  await prisma.followUp.delete({ where: { id: followUpId } });
  return { deleted: true };
}
