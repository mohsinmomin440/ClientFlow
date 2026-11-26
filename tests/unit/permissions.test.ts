import { describe, expect, it } from "vitest";
import {
  canAccessScopedRecord,
  hasPermission,
  requirePermission,
  requireSuperAdmin,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/permissions/constants";
import { checkRateLimit, resetRateLimitStore } from "@/lib/utils/rate-limit";

function makeContext(
  role: "ADMIN" | "MANAGER" | "EMPLOYEE",
  platformRole: "USER" | "SUPER_ADMIN" = "USER"
): TenantAuthContext {
  return {
    userId: "user_1",
    userEmail: "user@test.io",
    userName: "Test User",
    userImage: null,
    platformRole,
    sessionId: "sess_1",
    organizationId: "org_a",
    organizationName: "Org A",
    organizationSlug: "org-a",
    organizationStatus: "ACTIVE",
    role,
    roleId: null,
    employeeId: "emp_1",
    managedEmployeeIds: role === "MANAGER" ? ["emp_2"] : [],
    managedTeamIds: role === "MANAGER" ? ["team_1"] : [],
    permissions: new Set(DEFAULT_ROLE_PERMISSIONS[role]),
  };
}

describe("RBAC & Security Guards", () => {
  it("enforces role permissions accurately", () => {
    const admin = makeContext("ADMIN");
    const manager = makeContext("MANAGER");
    const employee = makeContext("EMPLOYEE");

    expect(hasPermission(admin, "settings.manage")).toBe(true);
    expect(hasPermission(manager, "leads.assign")).toBe(true);
    expect(hasPermission(manager, "settings.manage")).toBe(false);
    expect(hasPermission(employee, "leads.view")).toBe(true);
    expect(hasPermission(employee, "leads.delete")).toBe(false);
    expect(hasPermission(employee, "roles.manage")).toBe(false);

    expect(() => requirePermission(employee, "leads.delete")).toThrow(
      /Missing required permission/
    );
    expect(() => requireSuperAdmin(admin)).toThrow(
      /Platform Super Admin access required/
    );
    expect(() =>
      requireSuperAdmin(makeContext("ADMIN", "SUPER_ADMIN"))
    ).not.toThrow();
  });

  it("enforces record scoping for Admin, Manager, and Employee", () => {
    const admin = makeContext("ADMIN");
    const manager = makeContext("MANAGER");
    const employee = makeContext("EMPLOYEE");

    const emp2Record = { assignedToId: "emp_2", createdById: "emp_2" };
    const emp3Record = { assignedToId: "emp_3", createdById: "emp_3" };

    expect(canAccessScopedRecord(admin, emp3Record)).toBe(true);
    expect(canAccessScopedRecord(manager, emp2Record)).toBe(true);
    expect(canAccessScopedRecord(manager, emp3Record)).toBe(false);
    expect(canAccessScopedRecord(employee, { assignedToId: "emp_1" })).toBe(
      true
    );
    expect(canAccessScopedRecord(employee, emp2Record)).toBe(false);
  });

  it("enforces rate limiting window accurately", () => {
    resetRateLimitStore();
    expect(checkRateLimit("login:127.0.0.1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("login:127.0.0.1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("login:127.0.0.1", 2, 60_000).allowed).toBe(false);
  });
});
