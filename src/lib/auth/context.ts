import { headers } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { auth } from "@/lib/auth/auth";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/permissions/constants";
import {
  OrgRole,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { ForbiddenError, UnauthorizedError } from "@/lib/utils/errors";

function normalizeRole(role: string | null | undefined): OrgRole {
  const upper = (role ?? "EMPLOYEE").toUpperCase();
  if (upper === "ADMIN" || upper === "OWNER") return "ADMIN";
  if (upper === "MANAGER") return "MANAGER";
  return "EMPLOYEE";
}

export async function getOptionalSessionContext(
  requestHeaders?: Headers
): Promise<TenantAuthContext | null> {
  const hdrs = requestHeaders ?? (await headers());
  const sessionResult = await auth.api.getSession({ headers: hdrs });
  if (!sessionResult?.user || !sessionResult.session) {
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: sessionResult.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      platformRole: true,
      isActive: true,
    },
  });

  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  const memberships = await prisma.organizationMember.findMany({
    where: {
      userId: dbUser.id,
      isActive: true,
    },
    include: {
      organization: true,
      customRole: {
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) {
    return null;
  }

  const requestedActiveOrgId = sessionResult.session.activeOrganizationId;
  // Verify membership strictly on server; ignore unknown or non-member organization IDs
  const activeMembership =
    memberships.find((m) => m.organizationId === requestedActiveOrgId) ??
    memberships[0];

  if (activeMembership.organization.status === "SUSPENDED") {
    throw new ForbiddenError(
      "Your organization workspace is currently suspended. Contact platform support."
    );
  }

  if (sessionResult.session.activeOrganizationId !== activeMembership.organizationId) {
    await prisma.session.update({
      where: { id: sessionResult.session.id },
      data: { activeOrganizationId: activeMembership.organizationId },
    });
  }

  const role = normalizeRole(activeMembership.role);

  let permissionKeys: string[] = [];
  if (activeMembership.customRole) {
    permissionKeys = activeMembership.customRole.rolePermissions.map(
      (rp) => rp.permission.key
    );
  } else {
    const orgRole = await prisma.role.findFirst({
      where: {
        organizationId: activeMembership.organizationId,
        name: role,
      },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
      },
    });
    if (orgRole) {
      permissionKeys = orgRole.rolePermissions.map((rp) => rp.permission.key);
    } else {
      permissionKeys = [...DEFAULT_ROLE_PERMISSIONS[role]];
    }
  }

  const employee = await prisma.employee.findFirst({
    where: {
      organizationId: activeMembership.organizationId,
      OR: [{ userId: dbUser.id }, { email: dbUser.email.toLowerCase() }],
    },
    select: { id: true, status: true },
  });

  if (employee && employee.status === "INACTIVE") {
    throw new ForbiddenError("Your employee profile is inactive in this organization.");
  }

  let managedEmployeeIds: string[] = [];
  let managedTeamIds: string[] = [];

  if (employee && role === "MANAGER") {
    const [directReports, managedTeams] = await Promise.all([
      prisma.employee.findMany({
        where: {
          organizationId: activeMembership.organizationId,
          managerId: employee.id,
        },
        select: { id: true },
      }),
      prisma.team.findMany({
        where: {
          organizationId: activeMembership.organizationId,
          managerId: employee.id,
        },
        include: {
          members: { select: { employeeId: true } },
        },
      }),
    ]);

    managedTeamIds = managedTeams.map((t) => t.id);
    const idSet = new Set<string>(directReports.map((e) => e.id));
    for (const team of managedTeams) {
      for (const m of team.members) {
        idSet.add(m.employeeId);
      }
    }
    managedEmployeeIds = Array.from(idSet);
  }

  return {
    userId: dbUser.id,
    userEmail: dbUser.email,
    userName: dbUser.name,
    userImage: dbUser.image,
    platformRole: dbUser.platformRole,
    sessionId: sessionResult.session.id,
    organizationId: activeMembership.organizationId,
    organizationName: activeMembership.organization.name,
    organizationSlug: activeMembership.organization.slug,
    organizationStatus: activeMembership.organization.status,
    role,
    roleId: activeMembership.roleId,
    employeeId: employee?.id ?? null,
    managedEmployeeIds,
    managedTeamIds,
    permissions: new Set(permissionKeys),
  };
}

export async function requireAuthContext(
  requestHeaders?: Headers
): Promise<TenantAuthContext> {
  const ctx = await getOptionalSessionContext(requestHeaders);
  if (!ctx) {
    throw new UnauthorizedError("Authentication and active workspace membership required");
  }
  return ctx;
}

export async function switchActiveOrganization(
  userId: string,
  sessionId: string,
  targetOrganizationId: string
) {
  const membership = await prisma.organizationMember.findFirst({
    where: {
      userId,
      organizationId: targetOrganizationId,
      isActive: true,
    },
    include: { organization: true },
  });

  if (!membership) {
    throw new ForbiddenError("You are not a member of the selected organization.");
  }

  if (membership.organization.status === "SUSPENDED") {
    throw new ForbiddenError("Cannot switch to a suspended organization.");
  }

  await prisma.session.update({
    where: { id: sessionId },
    data: { activeOrganizationId: targetOrganizationId },
  });

  return membership.organization;
}
