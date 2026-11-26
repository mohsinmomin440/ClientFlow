import { prisma } from "@/lib/db/prisma";
import { isEmailConfigured, sendEmail } from "@/lib/email/resend";
import {
  requirePermission,
  requireSuperAdmin,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import { recordActivityLog } from "@/server/services/activity-service";

export async function getAdminOverview(ctx: TenantAuthContext) {
  requirePermission(ctx, "settings.manage");

  const [organization, members, invitations, roles, permissions] =
    await Promise.all([
      prisma.organization.findUniqueOrThrow({
        where: { id: ctx.organizationId },
        include: { setting: true },
      }),
      prisma.organizationMember.findMany({
        where: { organizationId: ctx.organizationId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
              emailVerified: true,
              isActive: true,
            },
          },
          customRole: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.invitation.findMany({
        where: { organizationId: ctx.organizationId },
        include: {
          inviter: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.role.findMany({
        where: { organizationId: ctx.organizationId },
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.permission.findMany({
        orderBy: [{ module: "asc" }, { key: "asc" }],
      }),
    ]);

  return {
    organization,
    members,
    invitations,
    roles: roles.map((r) => ({
      ...r,
      permissionKeys: r.rolePermissions.map((rp) => rp.permission.key),
    })),
    permissions,
    emailConfigured: isEmailConfigured(),
  };
}

export async function updateOrganizationSettings(
  ctx: TenantAuthContext,
  data: {
    name: string;
    logo?: string;
    email?: string;
    phone?: string;
    website?: string;
    industry?: string;
    address?: string;
    timezone: string;
    dateFormat: string;
    currency: string;
    allowSelfRegistration: boolean;
    emailRemindersEnabled: boolean;
    taskDeadlineHours: number;
  }
) {
  requirePermission(ctx, "settings.manage");

  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id: ctx.organizationId },
      data: {
        name: data.name,
        logo: data.logo || null,
        email: data.email || null,
        phone: data.phone || null,
        website: data.website || null,
        industry: data.industry || null,
        address: data.address || null,
      },
    });

    const setting = await tx.organizationSetting.upsert({
      where: { organizationId: ctx.organizationId },
      update: {
        timezone: data.timezone,
        dateFormat: data.dateFormat,
        currency: data.currency,
        allowSelfRegistration: data.allowSelfRegistration,
        emailRemindersEnabled: data.emailRemindersEnabled,
        taskDeadlineHours: data.taskDeadlineHours,
      },
      create: {
        organizationId: ctx.organizationId,
        timezone: data.timezone,
        dateFormat: data.dateFormat,
        currency: data.currency,
        allowSelfRegistration: data.allowSelfRegistration,
        emailRemindersEnabled: data.emailRemindersEnabled,
        taskDeadlineHours: data.taskDeadlineHours,
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "organization.settings_updated",
      entityType: "Organization",
      entityId: org.id,
      summary: "Updated organization profile and system preferences",
      tx,
    });

    return { organization: org, setting };
  });
}

export async function createOrganizationInvitation(
  ctx: TenantAuthContext,
  data: { email: string; role: "ADMIN" | "MANAGER" | "EMPLOYEE"; teamId?: string | null }
) {
  requirePermission(ctx, "users.invite");

  const email = data.email.toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    const existingMember = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: ctx.organizationId,
          userId: existingUser.id,
        },
      },
    });
    if (existingMember && existingMember.isActive) {
      throw new ConflictError("This user is already an active member of your organization");
    }
  }

  const pendingInvite = await prisma.invitation.findFirst({
    where: {
      organizationId: ctx.organizationId,
      email,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
  });
  if (pendingInvite) {
    throw new ConflictError("A pending invitation already exists for this email");
  }

  const invitation = await prisma.invitation.create({
    data: {
      organizationId: ctx.organizationId,
      email,
      role: data.role,
      status: "pending",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      inviterId: ctx.userId,
      teamId: data.teamId || null,
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteLink = `${appUrl}/register?invitationId=${invitation.id}&email=${encodeURIComponent(email)}`;

  const emailResult = await sendEmail({
    to: email,
    subject: `You're invited to join ${ctx.organizationName} on ClientFlow`,
    html: `<p>Hello,</p><p>${ctx.userName} invited you to join <strong>${ctx.organizationName}</strong> as <strong>${data.role}</strong>.</p><p><a href="${inviteLink}">Accept Invitation</a></p>`,
  });

  await recordActivityLog({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    actorName: ctx.userName,
    action: "member.invite",
    entityType: "Invitation",
    entityId: invitation.id,
    summary: `Invited ${email} as ${data.role}`,
  });

  return {
    invitation,
    emailSent: emailResult.sent,
    emailConfigured: emailResult.configured,
    inviteLink: emailResult.configured ? undefined : inviteLink,
  };
}

export async function updateOrganizationMember(
  ctx: TenantAuthContext,
  memberId: string,
  data: { role?: "ADMIN" | "MANAGER" | "EMPLOYEE"; roleId?: string | null; isActive?: boolean }
) {
  requirePermission(ctx, "roles.manage");

  const member = await prisma.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organizationId },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  if (!member) throw new NotFoundError("Organization member not found");

  if (member.userId === ctx.userId && data.isActive === false) {
    throw new ForbiddenError("You cannot deactivate your own membership");
  }

  return prisma.$transaction(async (tx) => {
    let targetRoleId = data.roleId;
    if (data.role && targetRoleId === undefined) {
      const roleRecord = await tx.role.findFirst({
        where: { organizationId: ctx.organizationId, name: data.role },
      });
      targetRoleId = roleRecord?.id ?? null;
    }

    const updated = await tx.organizationMember.update({
      where: { id: memberId },
      data: {
        ...(data.role ? { role: data.role } : {}),
        ...(targetRoleId !== undefined ? { roleId: targetRoleId } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });

    if (data.role || data.isActive !== undefined) {
      await tx.employee.updateMany({
        where: {
          organizationId: ctx.organizationId,
          OR: [{ userId: member.userId }, { email: member.user.email }],
        },
        data: {
          ...(data.role ? { roleName: data.role } : {}),
          ...(data.isActive !== undefined
            ? { status: data.isActive ? "ACTIVE" : "INACTIVE" }
            : {}),
        },
      });
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "member.update",
      entityType: "OrganizationMember",
      entityId: updated.id,
      summary: `Updated member ${member.user.name} (${updated.role})`,
      tx,
    });

    return updated;
  });
}

export async function updateRolePermissions(
  ctx: TenantAuthContext,
  roleId: string,
  permissionKeys: string[]
) {
  requirePermission(ctx, "roles.manage");

  const role = await prisma.role.findFirst({
    where: { id: roleId, organizationId: ctx.organizationId },
  });
  if (!role) throw new NotFoundError("Role not found");
  if (role.name === "ADMIN") {
    throw new ForbiddenError("Administrator role always retains full permissions");
  }

  const perms = await prisma.permission.findMany({
    where: { key: { in: permissionKeys } },
  });

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    if (perms.length > 0) {
      await tx.rolePermission.createMany({
        data: perms.map((p) => ({ roleId, permissionId: p.id })),
      });
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "role.permissions_updated",
      entityType: "Role",
      entityId: roleId,
      summary: `Updated permissions for ${role.name} (${perms.length} permissions)`,
      tx,
    });
  });

  return { roleId, permissionCount: perms.length };
}

export async function getUserPreferences(userId: string) {
  return prisma.userPreference.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

export async function updateUserPreferences(
  userId: string,
  data: {
    theme: "light" | "dark" | "system";
    emailNotifications: boolean;
    inAppNotifications: boolean;
    followUpReminders: boolean;
    taskReminders: boolean;
    dealUpdates: boolean;
  }
) {
  return prisma.userPreference.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  });
}

// ==========================================
// SUPER ADMIN PLATFORM MANAGEMENT
// ==========================================

export async function getPlatformOverview(ctx: TenantAuthContext) {
  requireSuperAdmin(ctx);

  const [organizations, users, totalLeads, totalCustomers, wonDeals] =
    await Promise.all([
      prisma.organization.findMany({
        include: {
          _count: {
            select: {
              members: true,
              leads: true,
              customers: true,
              deals: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          platformRole: true,
          isActive: true,
          emailVerified: true,
          createdAt: true,
          _count: { select: { memberships: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.lead.count(),
      prisma.customer.count(),
      prisma.deal.findMany({
        where: { status: "WON" },
        select: { value: true },
      }),
    ]);

  return {
    metrics: {
      totalOrganizations: organizations.length,
      activeOrganizations: organizations.filter((o) => o.status === "ACTIVE").length,
      totalUsers: users.length,
      totalLeads,
      totalCustomers,
      platformWonRevenue: wonDeals.reduce((sum, d) => sum + Number(d.value), 0),
    },
    organizations,
    users,
  };
}

export async function updatePlatformOrganization(
  ctx: TenantAuthContext,
  organizationId: string,
  data: {
    status?: "ACTIVE" | "TRIAL" | "SUSPENDED";
    plan?: "STARTER" | "PRO" | "ENTERPRISE";
    maxUsers?: number;
  }
) {
  requireSuperAdmin(ctx);

  const existing = await prisma.organization.findUnique({
    where: { id: organizationId },
  });
  if (!existing) throw new NotFoundError("Organization not found");

  return prisma.organization.update({
    where: { id: organizationId },
    data,
  });
}
