import { PermissionKey } from "@/lib/permissions/constants";
import { ForbiddenError } from "@/lib/utils/errors";

export type OrgRole = "ADMIN" | "MANAGER" | "EMPLOYEE";

export interface TenantAuthContext {
  userId: string;
  userEmail: string;
  userName: string;
  userImage: string | null;
  platformRole: "USER" | "SUPER_ADMIN";
  sessionId: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationStatus: "ACTIVE" | "TRIAL" | "SUSPENDED";
  role: OrgRole;
  roleId: string | null;
  employeeId: string | null;
  managedEmployeeIds: string[];
  managedTeamIds: string[];
  permissions: Set<string>;
}

export function hasPermission(
  ctx: Pick<TenantAuthContext, "permissions" | "role" | "platformRole">,
  permission: PermissionKey
): boolean {
  if (ctx.role === "ADMIN") return true;
  return ctx.permissions.has(permission);
}

export function requirePermission(
  ctx: Pick<TenantAuthContext, "permissions" | "role" | "platformRole">,
  permission: PermissionKey
): void {
  if (!hasPermission(ctx, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
}

export function requireSuperAdmin(
  ctx: Pick<TenantAuthContext, "platformRole">
): void {
  if (ctx.platformRole !== "SUPER_ADMIN") {
    throw new ForbiddenError("Platform Super Admin access required");
  }
}

export function canAccessScopedRecord(
  ctx: Pick<TenantAuthContext, "role" | "employeeId" | "managedEmployeeIds">,
  record: { assignedToId?: string | null; createdById?: string | null }
): boolean {
  if (ctx.role === "ADMIN") return true;
  if (!ctx.employeeId) return false;
  if (record.assignedToId === ctx.employeeId || record.createdById === ctx.employeeId) {
    return true;
  }
  if (ctx.role === "MANAGER") {
    if (!record.assignedToId) return true;
    return ctx.managedEmployeeIds.includes(record.assignedToId);
  }
  return false;
}

export function buildAssigneeScopeWhere(
  ctx: Pick<TenantAuthContext, "role" | "employeeId" | "managedEmployeeIds">,
  allowUnassignedForManager = true
) {
  if (ctx.role === "ADMIN") {
    return {};
  }
  if (!ctx.employeeId) {
    return { id: "__none__" };
  }
  if (ctx.role === "MANAGER") {
    const allowedIds = [ctx.employeeId, ...ctx.managedEmployeeIds];
    return allowUnassignedForManager
      ? {
          OR: [
            { assignedToId: { in: allowedIds } },
            { assignedToId: null },
            { createdById: ctx.employeeId },
          ],
        }
      : {
          OR: [
            { assignedToId: { in: allowedIds } },
            { createdById: ctx.employeeId },
          ],
        };
  }
  return {
    OR: [
      { assignedToId: ctx.employeeId },
      { createdById: ctx.employeeId },
    ],
  };
}
