import { Prisma, Priority, TaskStatus } from "@prisma/client";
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

export interface TaskListFilters {
  search?: string;
  status?: TaskStatus;
  priority?: Priority;
  assignedToId?: string;
  overdueOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listTasks(
  ctx: TenantAuthContext,
  filters: TaskListFilters = {}
) {
  requirePermission(ctx, "tasks.view");

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));
  const scopeWhere = buildAssigneeScopeWhere(ctx, true);

  const where: Prisma.TaskWhereInput = {
    AND: [
      { organizationId: ctx.organizationId },
      scopeWhere,
      filters.status ? { status: filters.status } : {},
      filters.priority ? { priority: filters.priority } : {},
      filters.assignedToId ? { assignedToId: filters.assignedToId } : {},
      filters.overdueOnly
        ? {
            status: { in: ["PENDING", "IN_PROGRESS"] },
            dueDate: { lt: new Date() },
          }
        : {},
      filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: "insensitive" } },
              { description: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: {
        assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
        createdBy: { select: { id: true, fullName: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
        customer: { select: { id: true, name: true, company: true } },
        deal: { select: { id: true, title: true } },
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.task.count({ where }),
  ]);

  const now = Date.now();
  return {
    items: items.map((t) => ({
      ...t,
      isOverdue:
        Boolean(t.dueDate && t.dueDate.getTime() < now) &&
        t.status !== "COMPLETED" &&
        t.status !== "CANCELLED",
    })),
    total,
    page,
    pageSize,
  };
}

export async function createTask(
  ctx: TenantAuthContext,
  data: {
    title: string;
    description?: string;
    assignedToId?: string | null;
    dueDate?: string | null;
    priority: Priority;
    status: TaskStatus;
    leadId?: string | null;
    customerId?: string | null;
    dealId?: string | null;
  }
) {
  requirePermission(ctx, "tasks.create");

  if (data.assignedToId) {
    const emp = await prisma.employee.findFirst({
      where: { id: data.assignedToId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundError("Assigned employee not found");
  }
  if (data.leadId) {
    const l = await prisma.lead.findFirst({
      where: { id: data.leadId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!l) throw new NotFoundError("Related lead not found");
  }
  if (data.customerId) {
    const c = await prisma.customer.findFirst({
      where: { id: data.customerId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!c) throw new NotFoundError("Related customer not found");
  }
  if (data.dealId) {
    const d = await prisma.deal.findFirst({
      where: { id: data.dealId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!d) throw new NotFoundError("Related deal not found");
  }

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        organizationId: ctx.organizationId,
        title: data.title,
        description: data.description || null,
        assignedToId: data.assignedToId ?? ctx.employeeId ?? null,
        createdById: ctx.employeeId,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        priority: data.priority,
        status: data.status,
        completedAt: data.status === "COMPLETED" ? new Date() : null,
        leadId: data.leadId || null,
        customerId: data.customerId || null,
        dealId: data.dealId || null,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
        customer: { select: { id: true, name: true, company: true } },
        deal: { select: { id: true, title: true } },
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "task.create",
      entityType: "Task",
      entityId: task.id,
      summary: `Created task "${task.title}"`,
      tx,
    });

    await notifyEmployeeIfLinked({
      organizationId: ctx.organizationId,
      employeeId: task.assignedToId,
      type: "TASK_ASSIGNED",
      title: `Task Assigned: ${task.title}`,
      message: `${ctx.userName} assigned a ${task.priority.toLowerCase()} priority task to you.`,
      link: "/tasks",
      excludeUserId: ctx.userId,
      tx,
    });

    return task;
  });
}

export async function updateTask(
  ctx: TenantAuthContext,
  taskId: string,
  data: Partial<{
    title: string;
    description?: string;
    assignedToId?: string | null;
    dueDate?: string | null;
    priority: Priority;
    status: TaskStatus;
    leadId?: string | null;
    customerId?: string | null;
    dealId?: string | null;
  }>
) {
  requirePermission(ctx, "tasks.update");

  const existing = await prisma.task.findFirst({
    where: { id: taskId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Task not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have permission to update this task");
  }

  return prisma.$transaction(async (tx) => {
    const nextStatus = data.status ?? existing.status;
    const task = await tx.task.update({
      where: { id: taskId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId } : {}),
        ...(data.dueDate !== undefined
          ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
          : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.leadId !== undefined ? { leadId: data.leadId || null } : {}),
        ...(data.customerId !== undefined ? { customerId: data.customerId || null } : {}),
        ...(data.dealId !== undefined ? { dealId: data.dealId || null } : {}),
        ...(data.status !== undefined
          ? { completedAt: nextStatus === "COMPLETED" ? new Date() : null }
          : {}),
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "task.update",
      entityType: "Task",
      entityId: task.id,
      summary: `Updated task "${task.title}" (${task.status})`,
      tx,
    });

    return task;
  });
}

export async function deleteTask(ctx: TenantAuthContext, taskId: string) {
  requirePermission(ctx, "tasks.delete");

  const existing = await prisma.task.findFirst({
    where: { id: taskId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Task not found");

  await prisma.task.delete({ where: { id: taskId } });
  return { deleted: true };
}
