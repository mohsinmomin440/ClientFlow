import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_DEFINITIONS,
} from "@/lib/permissions/constants";
import { slugify } from "@/lib/utils/format";

export async function ensurePermissionsSeeded(
  tx: Prisma.TransactionClient | typeof prisma = prisma
) {
  const existing = await tx.permission.findMany();
  const existingKeys = new Set(existing.map((p) => p.key));
  const missing = PERMISSION_DEFINITIONS.filter((p) => !existingKeys.has(p.key));

  if (missing.length > 0) {
    await tx.permission.createMany({
      data: missing.map((perm) => ({
        key: perm.key,
        module: perm.module,
        description: perm.description,
      })),
      skipDuplicates: true,
    });
    return tx.permission.findMany();
  }

  return existing;
}

export async function bootstrapOrganizationDefaults(
  tx: Prisma.TransactionClient,
  params: {
    organizationId: string;
    ownerUserId: string;
    ownerName: string;
    ownerEmail: string;
  }
) {
  const permissions = await ensurePermissionsSeeded(tx);
  const permMap = new Map(permissions.map((p) => [p.key, p.id]));

  // Create ADMIN, MANAGER, EMPLOYEE roles and batch-assign permissions
  const createdRoles: Record<string, string> = {};
  const rolePermissionPairs: { roleId: string; permissionId: string }[] = [];

  for (const roleName of ["ADMIN", "MANAGER", "EMPLOYEE"] as const) {
    const role = await tx.role.upsert({
      where: {
        organizationId_name: {
          organizationId: params.organizationId,
          name: roleName,
        },
      },
      update: {},
      create: {
        organizationId: params.organizationId,
        name: roleName,
        description: `Default ${roleName.toLowerCase()} role`,
        isSystem: true,
      },
    });
    createdRoles[roleName] = role.id;

    for (const key of DEFAULT_ROLE_PERMISSIONS[roleName]) {
      const permissionId = permMap.get(key);
      if (permissionId) {
        rolePermissionPairs.push({ roleId: role.id, permissionId });
      }
    }
  }

  if (rolePermissionPairs.length > 0) {
    await tx.rolePermission.createMany({
      data: rolePermissionPairs,
      skipDuplicates: true,
    });
  }

  // Ensure owner membership links to ADMIN role
  await tx.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: params.organizationId,
        userId: params.ownerUserId,
      },
    },
    update: {
      role: "ADMIN",
      roleId: createdRoles.ADMIN,
      isActive: true,
    },
    create: {
      organizationId: params.organizationId,
      userId: params.ownerUserId,
      role: "ADMIN",
      roleId: createdRoles.ADMIN,
      isActive: true,
    },
  });

  // Ensure employee profile exists for the owner
  await tx.employee.upsert({
    where: {
      organizationId_email: {
        organizationId: params.organizationId,
        email: params.ownerEmail.toLowerCase(),
      },
    },
    update: {
      userId: params.ownerUserId,
      roleName: "ADMIN",
      status: "ACTIVE",
    },
    create: {
      organizationId: params.organizationId,
      userId: params.ownerUserId,
      fullName: params.ownerName,
      email: params.ownerEmail.toLowerCase(),
      jobTitle: "Administrator",
      department: "Executive",
      roleName: "ADMIN",
      status: "ACTIVE",
    },
  });

  // Create default Sales Pipeline & 7 Stages
  const existingPipeline = await tx.pipeline.findFirst({
    where: { organizationId: params.organizationId, isDefault: true },
  });

  if (!existingPipeline) {
    const pipeline = await tx.pipeline.create({
      data: {
        organizationId: params.organizationId,
        name: "Core Sales Pipeline",
        isDefault: true,
      },
    });

    await tx.pipelineStage.createMany({
      data: DEFAULT_PIPELINE_STAGES.map((stage) => ({
        organizationId: params.organizationId,
        pipelineId: pipeline.id,
        name: stage.name,
        slug: stage.slug,
        position: stage.position,
        probability: stage.probability,
        color: stage.color,
        isWon: stage.isWon,
        isLost: stage.isLost,
      })),
    });
  }

  // Create default OrganizationSetting
  await tx.organizationSetting.upsert({
    where: { organizationId: params.organizationId },
    update: {},
    create: {
      organizationId: params.organizationId,
      timezone: "UTC",
      dateFormat: "MMM dd, yyyy",
      currency: "USD",
    },
  });

  return createdRoles;
}

export async function generateUniqueOrgSlug(name: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let counter = 1;
  while (await prisma.organization.findUnique({ where: { slug: candidate } })) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}
