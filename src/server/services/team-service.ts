import { prisma } from "@/lib/db/prisma";
import {
  requirePermission,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { NotFoundError } from "@/lib/utils/errors";
import { recordActivityLog } from "@/server/services/activity-service";

export async function listTeams(ctx: TenantAuthContext) {
  requirePermission(ctx, "employees.view");

  const teams = await prisma.team.findMany({
    where: { organizationId: ctx.organizationId },
    include: {
      manager: { select: { id: true, fullName: true, avatarUrl: true, jobTitle: true } },
      members: {
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              email: true,
              jobTitle: true,
              avatarUrl: true,
              assignedDeals: {
                where: { status: "WON" },
                select: { value: true },
              },
              assignedTasks: {
                select: { status: true },
              },
            },
          },
        },
      },
      _count: { select: { leads: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return teams.map((team) => {
    const revenue = team.members.reduce(
      (sum, tm) =>
        sum +
        tm.employee.assignedDeals.reduce((dSum, d) => dSum + Number(d.value), 0),
      0
    );
    const allTasks = team.members.flatMap((tm) => tm.employee.assignedTasks);
    const completedTasks = allTasks.filter((t) => t.status === "COMPLETED").length;

    return {
      id: team.id,
      name: team.name,
      description: team.description,
      manager: team.manager,
      leadsCount: team._count.leads,
      memberCount: team.members.length,
      revenue,
      taskCompletionRate:
        allTasks.length > 0
          ? Math.round((completedTasks / allTasks.length) * 100)
          : 0,
      members: team.members.map((tm) => ({
        id: tm.id,
        role: tm.role,
        employee: {
          id: tm.employee.id,
          fullName: tm.employee.fullName,
          email: tm.employee.email,
          jobTitle: tm.employee.jobTitle,
          avatarUrl: tm.employee.avatarUrl,
        },
      })),
      createdAt: team.createdAt,
    };
  });
}

export async function createTeam(
  ctx: TenantAuthContext,
  data: {
    name: string;
    description?: string;
    managerId?: string | null;
    memberIds?: string[];
  }
) {
  requirePermission(ctx, "employees.create");

  return prisma.$transaction(async (tx) => {
    if (data.managerId) {
      const mgr = await tx.employee.findFirst({
        where: { id: data.managerId, organizationId: ctx.organizationId },
      });
      if (!mgr) throw new NotFoundError("Manager not found in organization");
    }

    const team = await tx.team.create({
      data: {
        organizationId: ctx.organizationId,
        name: data.name,
        description: data.description || null,
        managerId: data.managerId || null,
      },
    });

    const uniqueIds = new Set(data.memberIds ?? []);
    if (data.managerId) uniqueIds.add(data.managerId);

    for (const empId of uniqueIds) {
      const emp = await tx.employee.findFirst({
        where: { id: empId, organizationId: ctx.organizationId },
      });
      if (emp) {
        await tx.teamMember.create({
          data: {
            organizationId: ctx.organizationId,
            teamId: team.id,
            employeeId: emp.id,
            role: emp.id === data.managerId ? "LEAD" : "MEMBER",
          },
        });
      }
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "team.create",
      entityType: "Team",
      entityId: team.id,
      summary: `Created team "${team.name}"`,
      tx,
    });

    return team;
  });
}

export async function updateTeam(
  ctx: TenantAuthContext,
  teamId: string,
  data: Partial<{
    name: string;
    description?: string;
    managerId?: string | null;
    memberIds?: string[];
  }>
) {
  requirePermission(ctx, "employees.update");

  const existing = await prisma.team.findFirst({
    where: { id: teamId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Team not found");

  return prisma.$transaction(async (tx) => {
    const team = await tx.team.update({
      where: { id: teamId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.managerId !== undefined ? { managerId: data.managerId || null } : {}),
      },
    });

    if (data.memberIds) {
      await tx.teamMember.deleteMany({
        where: { teamId, organizationId: ctx.organizationId },
      });

      const uniqueIds = new Set(data.memberIds);
      const mgrId = data.managerId !== undefined ? data.managerId : existing.managerId;
      if (mgrId) uniqueIds.add(mgrId);

      for (const empId of uniqueIds) {
        const emp = await tx.employee.findFirst({
          where: { id: empId, organizationId: ctx.organizationId },
        });
        if (emp) {
          await tx.teamMember.create({
            data: {
              organizationId: ctx.organizationId,
              teamId: team.id,
              employeeId: emp.id,
              role: emp.id === mgrId ? "LEAD" : "MEMBER",
            },
          });
        }
      }
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "team.update",
      entityType: "Team",
      entityId: team.id,
      summary: `Updated team "${team.name}"`,
      tx,
    });

    return team;
  });
}

export async function deleteTeam(ctx: TenantAuthContext, teamId: string) {
  requirePermission(ctx, "employees.delete");
  const existing = await prisma.team.findFirst({
    where: { id: teamId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Team not found");

  await prisma.team.delete({ where: { id: teamId } });
  return { deleted: true };
}
