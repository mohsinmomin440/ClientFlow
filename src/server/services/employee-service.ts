import { EmploymentStatus, OrgRoleName } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  requirePermission,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { ConflictError, NotFoundError } from "@/lib/utils/errors";
import { recordActivityLog } from "@/server/services/activity-service";

export async function listEmployees(
  ctx: TenantAuthContext,
  params: { search?: string; status?: EmploymentStatus; department?: string } = {}
) {
  // Employees can view basic assignee directory when creating/assigning CRM items if permitted;
  // full employee management details require employees.view
  if (
    !ctx.permissions.has("employees.view") &&
    !ctx.permissions.has("leads.view") &&
    !ctx.permissions.has("tasks.view")
  ) {
    requirePermission(ctx, "employees.view");
  }

  const employees = await prisma.employee.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(params.status ? { status: params.status } : {}),
      ...(params.department ? { department: params.department } : {}),
      ...(params.search
        ? {
            OR: [
              { fullName: { contains: params.search, mode: "insensitive" } },
              { email: { contains: params.search, mode: "insensitive" } },
              { jobTitle: { contains: params.search, mode: "insensitive" } },
              { department: { contains: params.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      manager: { select: { id: true, fullName: true } },
      teamMemberships: {
        include: { team: { select: { id: true, name: true } } },
      },
      assignedDeals: {
        where: { status: "WON" },
        select: { value: true },
      },
      _count: {
        select: {
          assignedLeads: true,
          assignedTasks: true,
          assignedDeals: true,
        },
      },
    },
    orderBy: [{ roleName: "asc" }, { fullName: "asc" }],
  });

  const canViewDirectoryDetails = ctx.role === "ADMIN" || ctx.permissions.has("employees.view");

  return employees.map((emp) => ({
    ...emp,
    phone: canViewDirectoryDetails ? emp.phone : null,
    wonRevenue: canViewDirectoryDetails
      ? emp.assignedDeals.reduce((sum, d) => sum + Number(d.value), 0)
      : 0,
    wonDealsCount: canViewDirectoryDetails ? emp.assignedDeals.length : 0,
    teams: emp.teamMemberships.map((tm) => tm.team),
  }));
}

export async function getEmployeeById(ctx: TenantAuthContext, employeeId: string) {
  requirePermission(ctx, "employees.view");

  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: ctx.organizationId },
    include: {
      manager: { select: { id: true, fullName: true, jobTitle: true } },
      subordinates: { select: { id: true, fullName: true, jobTitle: true } },
      teamMemberships: {
        include: { team: { select: { id: true, name: true } } },
      },
      assignedLeads: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, firstName: true, lastName: true, status: true, estimatedValue: true },
      },
      assignedDeals: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { stage: { select: { name: true, color: true } } },
      },
      assignedTasks: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!employee) throw new NotFoundError("Employee not found");

  return {
    ...employee,
    assignedLeads: employee.assignedLeads.map((l) => ({
      ...l,
      estimatedValue: Number(l.estimatedValue),
    })),
    assignedDeals: employee.assignedDeals.map((d) => ({
      ...d,
      value: Number(d.value),
    })),
  };
}

export async function createEmployee(
  ctx: TenantAuthContext,
  data: {
    fullName: string;
    email: string;
    phone?: string;
    avatarUrl?: string;
    jobTitle: string;
    department: string;
    managerId?: string | null;
    teamId?: string | null;
    joiningDate?: string;
    status: EmploymentStatus;
    roleName: OrgRoleName;
  }
) {
  requirePermission(ctx, "employees.create");

  const email = data.email.toLowerCase();
  const existing = await prisma.employee.findUnique({
    where: { organizationId_email: { organizationId: ctx.organizationId, email } },
  });
  if (existing) {
    throw new ConflictError("An employee with this email already exists in this organization");
  }

  if (data.managerId) {
    const mgr = await prisma.employee.findFirst({
      where: { id: data.managerId, organizationId: ctx.organizationId },
    });
    if (!mgr) throw new NotFoundError("Manager not found in organization");
  }

  return prisma.$transaction(async (tx) => {
    const linkedUser = await tx.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const employee = await tx.employee.create({
      data: {
        organizationId: ctx.organizationId,
        userId: linkedUser?.id ?? null,
        fullName: data.fullName,
        email,
        phone: data.phone || null,
        avatarUrl: data.avatarUrl || null,
        jobTitle: data.jobTitle,
        department: data.department,
        managerId: data.managerId || null,
        joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
        status: data.status,
        roleName: data.roleName,
      },
    });

    if (data.teamId) {
      const team = await tx.team.findFirst({
        where: { id: data.teamId, organizationId: ctx.organizationId },
      });
      if (team) {
        await tx.teamMember.create({
          data: {
            organizationId: ctx.organizationId,
            teamId: team.id,
            employeeId: employee.id,
            role: data.roleName === "MANAGER" ? "LEAD" : "MEMBER",
          },
        });
      }
    }

    if (linkedUser) {
      const roleRow = await tx.role.findFirst({
        where: { organizationId: ctx.organizationId, name: data.roleName },
      });
      await tx.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: ctx.organizationId,
            userId: linkedUser.id,
          },
        },
        update: {
          role: data.roleName,
          roleId: roleRow?.id ?? null,
          isActive: data.status !== "INACTIVE",
        },
        create: {
          organizationId: ctx.organizationId,
          userId: linkedUser.id,
          role: data.roleName,
          roleId: roleRow?.id ?? null,
          isActive: data.status !== "INACTIVE",
        },
      });
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "employee.create",
      entityType: "Employee",
      entityId: employee.id,
      summary: `Added employee ${employee.fullName} (${employee.jobTitle})`,
      tx,
    });

    return employee;
  });
}

export async function updateEmployee(
  ctx: TenantAuthContext,
  employeeId: string,
  data: Partial<{
    fullName: string;
    email: string;
    phone?: string;
    avatarUrl?: string;
    jobTitle: string;
    department: string;
    managerId?: string | null;
    joiningDate?: string;
    status: EmploymentStatus;
    roleName: OrgRoleName;
  }>
) {
  requirePermission(ctx, "employees.update");

  const existing = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Employee not found");

  return prisma.$transaction(async (tx) => {
    const updated = await tx.employee.update({
      where: { id: employeeId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.email !== undefined ? { email: data.email.toLowerCase() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl || null } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.managerId !== undefined ? { managerId: data.managerId || null } : {}),
        ...(data.joiningDate !== undefined
          ? { joiningDate: new Date(data.joiningDate) }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.roleName !== undefined ? { roleName: data.roleName } : {}),
      },
    });

    if (existing.userId && (data.roleName || data.status)) {
      const roleRow = data.roleName
        ? await tx.role.findFirst({
            where: { organizationId: ctx.organizationId, name: data.roleName },
          })
        : null;

      await tx.organizationMember.updateMany({
        where: {
          organizationId: ctx.organizationId,
          userId: existing.userId,
        },
        data: {
          ...(data.roleName ? { role: data.roleName } : {}),
          ...(roleRow ? { roleId: roleRow.id } : {}),
          ...(data.status ? { isActive: data.status !== "INACTIVE" } : {}),
        },
      });
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "employee.update",
      entityType: "Employee",
      entityId: updated.id,
      summary: `Employee updated: ${updated.fullName} (${updated.status})`,
      tx,
    });

    return updated;
  });
}

export async function deactivateEmployee(ctx: TenantAuthContext, employeeId: string) {
  requirePermission(ctx, "employees.delete");
  return updateEmployee(ctx, employeeId, { status: "INACTIVE" });
}
