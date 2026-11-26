// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/permissions/constants";
import type { TenantAuthContext } from "@/lib/permissions/check";

// Use isolated TEST_DATABASE_URL when configured so dev database remains untouched
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

describe("PostgreSQL Integration, RBAC & Multi-Tenant Security", () => {
  let prisma: typeof import("@/lib/db/prisma").prisma;
  let bootstrapOrganizationDefaults: typeof import("@/server/services/organization-bootstrap").bootstrapOrganizationDefaults;
  let leadService: typeof import("@/server/services/lead-service");
  let customerService: typeof import("@/server/services/customer-service");
  let dealService: typeof import("@/server/services/deal-service");
  let analyticsService: typeof import("@/server/services/analytics-service");
  let adminService: typeof import("@/server/services/admin-service");
  let authContext: typeof import("@/lib/auth/context");

  let ctxOrgAAdmin: TenantAuthContext;
  let ctxOrgAEmployee: TenantAuthContext;
  let ctxOrgBAdmin: TenantAuthContext;
  let orgAId = "";
  let orgBId = "";
  let userAId = "";
  let userAEmployeeId = "";
  let userBId = "";
  let sessionAId = "";

  beforeAll(async () => {
    const dbMod = await import("@/lib/db/prisma");
    prisma = dbMod.prisma;
    bootstrapOrganizationDefaults = (
      await import("@/server/services/organization-bootstrap")
    ).bootstrapOrganizationDefaults;
    leadService = await import("@/server/services/lead-service");
    customerService = await import("@/server/services/customer-service");
    dealService = await import("@/server/services/deal-service");
    analyticsService = await import("@/server/services/analytics-service");
    adminService = await import("@/server/services/admin-service");
    authContext = await import("@/lib/auth/context");

    const pass = await hashPassword("TestPass@2026");
    const suffix = Date.now();

    const userA = await prisma.user.create({
      data: {
        name: "Alice Admin",
        email: `alice-${suffix}@orga.test`,
        emailVerified: true,
        platformRole: "USER",
      },
    });
    userAId = userA.id;

    const userAStaff = await prisma.user.create({
      data: {
        name: "Bob Rep",
        email: `bob-${suffix}@orga.test`,
        emailVerified: true,
        platformRole: "USER",
      },
    });
    userAEmployeeId = userAStaff.id;

    const userB = await prisma.user.create({
      data: {
        name: "Victor OrgB",
        email: `victor-${suffix}@orgb.test`,
        emailVerified: true,
        platformRole: "USER",
      },
    });
    userBId = userB.id;

    for (const u of [userA, userAStaff, userB]) {
      await prisma.account.create({
        data: {
          id: `acc_int_${u.id}`,
          accountId: u.id,
          providerId: "credential",
          userId: u.id,
          password: pass,
        },
      });
    }

    const orgA = await prisma.organization.create({
      data: { name: "Alpha Corp", slug: `alpha-${suffix}` },
    });
    orgAId = orgA.id;

    const orgB = await prisma.organization.create({
      data: { name: "Beta Holdings", slug: `beta-${suffix}` },
    });
    orgBId = orgB.id;

    const rolesA = await prisma.$transaction((tx) =>
      bootstrapOrganizationDefaults(tx, {
        organizationId: orgA.id,
        ownerUserId: userA.id,
        ownerName: userA.name,
        ownerEmail: userA.email,
      })
    );

    await prisma.$transaction((tx) =>
      bootstrapOrganizationDefaults(tx, {
        organizationId: orgB.id,
        ownerUserId: userB.id,
        ownerName: userB.name,
        ownerEmail: userB.email,
      })
    );

    const empBob = await prisma.employee.create({
      data: {
        organizationId: orgA.id,
        userId: userAStaff.id,
        fullName: userAStaff.name,
        email: userAStaff.email,
        jobTitle: "Sales Rep",
        department: "Sales",
        roleName: "EMPLOYEE",
      },
    });

    await prisma.organizationMember.create({
      data: {
        organizationId: orgA.id,
        userId: userAStaff.id,
        role: "EMPLOYEE",
        roleId: rolesA.EMPLOYEE,
      },
    });

    const empAlice = await prisma.employee.findFirstOrThrow({
      where: { organizationId: orgA.id, userId: userA.id },
    });
    const empVictor = await prisma.employee.findFirstOrThrow({
      where: { organizationId: orgB.id, userId: userB.id },
    });

    const sessA = await prisma.session.create({
      data: {
        id: `sess_${suffix}`,
        token: `tok_${suffix}`,
        userId: userA.id,
        activeOrganizationId: orgA.id,
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    sessionAId = sessA.id;

    ctxOrgAAdmin = {
      userId: userA.id,
      userEmail: userA.email,
      userName: userA.name,
      userImage: null,
      platformRole: "USER",
      sessionId: sessA.id,
      organizationId: orgA.id,
      organizationName: orgA.name,
      organizationSlug: orgA.slug,
      organizationStatus: "ACTIVE",
      role: "ADMIN",
      roleId: rolesA.ADMIN,
      employeeId: empAlice.id,
      managedEmployeeIds: [],
      managedTeamIds: [],
      permissions: new Set(DEFAULT_ROLE_PERMISSIONS.ADMIN),
    };

    ctxOrgAEmployee = {
      ...ctxOrgAAdmin,
      userId: userAStaff.id,
      userEmail: userAStaff.email,
      userName: userAStaff.name,
      role: "EMPLOYEE",
      roleId: rolesA.EMPLOYEE,
      employeeId: empBob.id,
      permissions: new Set(DEFAULT_ROLE_PERMISSIONS.EMPLOYEE),
    };

    ctxOrgBAdmin = {
      userId: userB.id,
      userEmail: userB.email,
      userName: userB.name,
      userImage: null,
      platformRole: "USER",
      sessionId: `sess_b_${suffix}`,
      organizationId: orgB.id,
      organizationName: orgB.name,
      organizationSlug: orgB.slug,
      organizationStatus: "ACTIVE",
      role: "ADMIN",
      roleId: null,
      employeeId: empVictor.id,
      managedEmployeeIds: [],
      managedTeamIds: [],
      permissions: new Set(DEFAULT_ROLE_PERMISSIONS.ADMIN),
    };
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.session.deleteMany({ where: { id: sessionAId } });
      await prisma.organization.deleteMany({
        where: { id: { in: [orgAId, orgBId].filter(Boolean) } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [userAId, userAEmployeeId, userBId].filter(Boolean) } },
      });
      await prisma.$disconnect();
    }
  });

  it("executes Lead CRUD, transactional conversion to Customer + Deal, and prevents duplicate conversion", async () => {
    const lead = await leadService.createLead(ctxOrgAAdmin, {
      firstName: "Jordan",
      lastName: "Blake",
      email: "jordan@prospect.io",
      company: "Blake Systems",
      source: "WEBSITE",
      status: "QUALIFIED",
      priority: "HIGH",
      estimatedValue: 35000,
    });

    expect(lead.id).toBeTruthy();

    const searchRes = await leadService.listLeads(ctxOrgAAdmin, {
      search: "Jordan",
    });
    expect(searchRes.items.some((l) => l.id === lead.id)).toBe(true);

    const updated = await leadService.updateLead(ctxOrgAAdmin, lead.id, {
      status: "PROPOSAL",
    });
    expect(updated.status).toBe("PROPOSAL");

    const conversion = await leadService.convertLeadToCustomer(
      ctxOrgAAdmin,
      lead.id,
      {
        customerType: "ENTERPRISE",
        createDeal: true,
        dealTitle: "Blake Systems Enterprise Deal",
        dealValue: 35000,
      }
    );

    expect(conversion.alreadyConverted).toBe(false);
    expect(conversion.customer.company).toBe("Blake Systems");
    expect(conversion.deal?.title).toBe("Blake Systems Enterprise Deal");

    // Re-converting returns idempotently without duplicating Customer
    const secondConversion = await leadService.convertLeadToCustomer(
      ctxOrgAAdmin,
      lead.id,
      { customerType: "ENTERPRISE", createDeal: false }
    );
    expect(secondConversion.alreadyConverted).toBe(true);
    expect(secondConversion.customer.id).toBe(conversion.customer.id);
  });

  it("handles Deal pipeline stage moves, won/lost outcomes, and real analytics calculations", async () => {
    const boardBefore = await dealService.getPipelineBoard(ctxOrgAAdmin);
    const deal = await dealService.createDeal(ctxOrgAAdmin, {
      title: "Delta Expansion",
      value: 50000,
    });

    const wonStage = boardBefore.stages.find((s) => s.isWon)!;
    const moved = await dealService.moveDealStage(ctxOrgAAdmin, deal.id, {
      stageId: wonStage.id,
    });

    expect(moved.status).toBe("WON");
    expect(moved.probability).toBe(100);

    const dashboard = await analyticsService.getDashboardData(ctxOrgAAdmin, {
      range: "30D",
    });
    expect(dashboard.kpis.totalRevenue.value).toBeGreaterThanOrEqual(50000);
    expect(dashboard.kpis.closedDeals.value).toBeGreaterThanOrEqual(1);
  });

  it("enforces strict Multi-Tenant Isolation (Company A cannot read, update, delete, or switch into Company B)", async () => {
    const orgBLead = await leadService.createLead(ctxOrgBAdmin, {
      firstName: "Secret",
      lastName: "LeadB",
      email: "secret@orgb.io",
      company: "OrgB Confidential",
      source: "DIRECT",
      status: "NEW",
      priority: "URGENT",
      estimatedValue: 99000,
    });

    const orgBCustomer = await customerService.createCustomer(ctxOrgBAdmin, {
      name: "OrgB VIP",
      email: "vip@orgb.io",
      company: "OrgB VIP Corp",
      customerType: "ENTERPRISE",
    });

    const orgBDeal = await dealService.createDeal(ctxOrgBAdmin, {
      title: "OrgB Secret Deal",
      value: 120000,
      customerId: orgBCustomer.id,
    });

    // Company A cannot read Company B records
    await expect(
      leadService.getLeadById(ctxOrgAAdmin, orgBLead.id)
    ).rejects.toThrow(/not found/i);
    await expect(
      customerService.getCustomerById(ctxOrgAAdmin, orgBCustomer.id)
    ).rejects.toThrow(/not found/i);
    await expect(
      dealService.getDealById(ctxOrgAAdmin, orgBDeal.id)
    ).rejects.toThrow(/not found/i);

    // Company A cannot list Company B leads
    const orgALeads = await leadService.listLeads(ctxOrgAAdmin, {
      search: "Secret",
    });
    expect(orgALeads.items.some((l) => l.id === orgBLead.id)).toBe(false);

    // Company A cannot update or delete Company B records
    await expect(
      leadService.updateLead(ctxOrgAAdmin, orgBLead.id, { firstName: "Hacked" })
    ).rejects.toThrow(/not found/i);
    await expect(
      leadService.deleteLead(ctxOrgAAdmin, orgBLead.id)
    ).rejects.toThrow(/not found/i);
    await expect(
      customerService.deleteCustomer(ctxOrgAAdmin, orgBCustomer.id)
    ).rejects.toThrow(/not found/i);
    await expect(
      dealService.deleteDeal(ctxOrgAAdmin, orgBDeal.id)
    ).rejects.toThrow(/not found/i);

    // Company A cannot assign Org B's employee
    await expect(
      leadService.createLead(ctxOrgAAdmin, {
        firstName: "Cross",
        lastName: "Tenant",
        email: "cross@orga.io",
        source: "WEBSITE",
        status: "NEW",
        priority: "LOW",
        estimatedValue: 1000,
        assignedToId: ctxOrgBAdmin.employeeId,
      })
    ).rejects.toThrow(/does not exist in this organization/i);

    // Unauthorized organization switching is blocked
    await expect(
      authContext.switchActiveOrganization(userAId, sessionAId, orgBId)
    ).rejects.toThrow(/not a member/i);
  });

  it("blocks unauthorized RBAC operations for Employees and Platform Admin for Org Admins", async () => {
    const adminLead = await leadService.createLead(ctxOrgAAdmin, {
      firstName: "Admin",
      lastName: "Owned",
      email: "admin-owned@orga.io",
      source: "DIRECT",
      status: "NEW",
      priority: "MEDIUM",
      estimatedValue: 5000,
      assignedToId: ctxOrgAAdmin.employeeId,
    });

    // Employee cannot delete leads, reassign leads, or access admin settings
    await expect(
      leadService.deleteLead(ctxOrgAEmployee, adminLead.id)
    ).rejects.toThrow(/Missing required permission/i);

    await expect(
      leadService.getLeadById(ctxOrgAEmployee, adminLead.id)
    ).rejects.toThrow(/do not have access/i);

    await expect(
      adminService.getAdminOverview(ctxOrgAEmployee)
    ).rejects.toThrow(/Missing required permission/i);

    // Org Admin (non-SUPER_ADMIN) cannot access Platform Super Admin area
    await expect(
      adminService.getPlatformOverview(ctxOrgAAdmin)
    ).rejects.toThrow(/Super Admin/i);
  });
});
