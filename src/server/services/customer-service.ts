import { CustomerType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  buildAssigneeScopeWhere,
  canAccessScopedRecord,
  requirePermission,
  TenantAuthContext,
} from "@/lib/permissions/check";
import { ForbiddenError, NotFoundError } from "@/lib/utils/errors";
import { escapeCsvCell } from "@/lib/utils/format";
import { recordActivityLog } from "@/server/services/activity-service";

export interface CustomerListFilters {
  search?: string;
  customerType?: CustomerType;
  assignedToId?: string;
  page?: number;
  pageSize?: number;
}

export async function listCustomers(
  ctx: TenantAuthContext,
  filters: CustomerListFilters = {}
) {
  requirePermission(ctx, "customers.view");

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const scopeWhere =
    ctx.role === "ADMIN" ? {} : buildAssigneeScopeWhere(ctx, true);

  // Customer model doesn't have createdById; strip createdById from OR if present
  const normalizedScope: Prisma.CustomerWhereInput =
    ctx.role === "ADMIN"
      ? {}
      : ctx.role === "MANAGER"
        ? {
            OR: [
              { assignedToId: { in: [ctx.employeeId ?? "__none__", ...ctx.managedEmployeeIds] } },
              { assignedToId: null },
            ],
          }
        : {
            OR: [
              { assignedToId: ctx.employeeId ?? "__none__" },
              { assignedToId: null },
            ],
          };
  void scopeWhere;

  const where: Prisma.CustomerWhereInput = {
    AND: [
      { organizationId: ctx.organizationId },
      normalizedScope,
      filters.customerType ? { customerType: filters.customerType } : {},
      filters.assignedToId ? { assignedToId: filters.assignedToId } : {},
      filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" } },
              { email: { contains: filters.search, mode: "insensitive" } },
              { company: { contains: filters.search, mode: "insensitive" } },
              { industry: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const [items, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      include: {
        assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
        _count: { select: { contacts: true, deals: true, tasks: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.customer.count({ where }),
  ]);

  return { items, total, page, pageSize };
}

export async function getCustomerById(ctx: TenantAuthContext, customerId: string) {
  requirePermission(ctx, "customers.view");

  const customer = await prisma.customer.findFirst({
    where: { id: customerId, organizationId: ctx.organizationId },
    include: {
      assignedTo: {
        select: { id: true, fullName: true, email: true, jobTitle: true, avatarUrl: true },
      },
      sourceLead: { select: { id: true, firstName: true, lastName: true, source: true } },
      contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      customerNotes: {
        include: { author: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
      deals: {
        include: {
          stage: { select: { id: true, name: true, color: true } },
          assignedTo: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      tasks: {
        include: { assignedTo: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
      followUps: {
        include: { assignedTo: { select: { id: true, fullName: true } } },
        orderBy: { scheduledAt: "desc" },
      },
    },
  });

  if (!customer) throw new NotFoundError("Customer not found");
  if (
    ctx.role === "EMPLOYEE" &&
    customer.assignedToId &&
    customer.assignedToId !== ctx.employeeId
  ) {
    throw new ForbiddenError("You do not have access to this customer");
  }
  if (
    ctx.role === "MANAGER" &&
    customer.assignedToId &&
    !canAccessScopedRecord(ctx, customer)
  ) {
    throw new ForbiddenError("You do not have access to this customer");
  }

  return {
    ...customer,
    deals: customer.deals.map((d) => ({ ...d, value: Number(d.value) })),
  };
}

export async function createCustomer(
  ctx: TenantAuthContext,
  data: {
    name: string;
    email: string;
    phone?: string;
    company: string;
    industry?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    website?: string;
    assignedToId?: string | null;
    customerType: CustomerType;
    notes?: string;
  }
) {
  requirePermission(ctx, "customers.create");

  if (data.assignedToId) {
    const emp = await prisma.employee.findFirst({
      where: { id: data.assignedToId, organizationId: ctx.organizationId },
      select: { id: true },
    });
    if (!emp) throw new NotFoundError("Assigned employee not found in organization");
  }

  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        organizationId: ctx.organizationId,
        name: data.name,
        email: data.email.toLowerCase(),
        phone: data.phone || null,
        company: data.company,
        industry: data.industry || null,
        address: data.address || null,
        city: data.city || null,
        state: data.state || null,
        country: data.country || null,
        website: data.website || null,
        assignedToId: data.assignedToId ?? ctx.employeeId ?? null,
        customerType: data.customerType,
        notes: data.notes || null,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "customer.create",
      entityType: "Customer",
      entityId: customer.id,
      summary: `Customer created: ${customer.company}`,
      tx,
    });

    return customer;
  });
}

export async function updateCustomer(
  ctx: TenantAuthContext,
  customerId: string,
  data: Partial<{
    name: string;
    email: string;
    phone?: string;
    company: string;
    industry?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    website?: string;
    assignedToId?: string | null;
    customerType: CustomerType;
    notes?: string;
  }>
) {
  requirePermission(ctx, "customers.update");

  const existing = await prisma.customer.findFirst({
    where: { id: customerId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Customer not found");
  if (
    ctx.role === "EMPLOYEE" &&
    existing.assignedToId &&
    existing.assignedToId !== ctx.employeeId
  ) {
    throw new ForbiddenError("You cannot update this customer");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.customer.update({
      where: { id: customerId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.email !== undefined ? { email: data.email.toLowerCase() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.industry !== undefined ? { industry: data.industry || null } : {}),
        ...(data.address !== undefined ? { address: data.address || null } : {}),
        ...(data.city !== undefined ? { city: data.city || null } : {}),
        ...(data.state !== undefined ? { state: data.state || null } : {}),
        ...(data.country !== undefined ? { country: data.country || null } : {}),
        ...(data.website !== undefined ? { website: data.website || null } : {}),
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId } : {}),
        ...(data.customerType !== undefined ? { customerType: data.customerType } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "customer.update",
      entityType: "Customer",
      entityId: updated.id,
      summary: `Updated customer ${updated.company}`,
      tx,
    });

    return updated;
  });
}

export async function deleteCustomer(ctx: TenantAuthContext, customerId: string) {
  requirePermission(ctx, "customers.delete");

  const existing = await prisma.customer.findFirst({
    where: { id: customerId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Customer not found");

  await prisma.$transaction(async (tx) => {
    await tx.customer.delete({ where: { id: customerId } });
    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "customer.delete",
      entityType: "Customer",
      entityId: customerId,
      summary: `Deleted customer ${existing.company}`,
      tx,
    });
  });

  return { deleted: true };
}

export async function addCustomerNote(
  ctx: TenantAuthContext,
  customerId: string,
  content: string
) {
  requirePermission(ctx, "customers.update");
  const existing = await prisma.customer.findFirst({
    where: { id: customerId, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError("Customer not found");

  return prisma.customerNote.create({
    data: {
      organizationId: ctx.organizationId,
      customerId,
      authorId: ctx.employeeId,
      content,
    },
    include: { author: { select: { id: true, fullName: true } } },
  });
}

export async function exportCustomersCsv(
  ctx: TenantAuthContext,
  filters: CustomerListFilters = {}
) {
  requirePermission(ctx, "customers.view");
  requirePermission(ctx, "reports.export");

  const { items } = await listCustomers(ctx, { ...filters, page: 1, pageSize: 100 });
  const headers = [
    "Customer Name",
    "Company",
    "Email",
    "Phone",
    "Industry",
    "Type",
    "City",
    "Country",
    "Assigned To",
    "Created At",
  ];
  const rows = items.map((c) => [
    c.name,
    c.company,
    c.email,
    c.phone ?? "",
    c.industry ?? "",
    c.customerType,
    c.city ?? "",
    c.country ?? "",
    c.assignedTo?.fullName ?? "Unassigned",
    c.createdAt.toISOString(),
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}

// ==========================================
// CONTACTS
// ==========================================

export async function listContacts(
  ctx: TenantAuthContext,
  params: { search?: string; customerId?: string } = {}
) {
  requirePermission(ctx, "customers.view");

  return prisma.contact.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(params.customerId ? { customerId: params.customerId } : {}),
      ...(params.search
        ? {
            OR: [
              { firstName: { contains: params.search, mode: "insensitive" } },
              { lastName: { contains: params.search, mode: "insensitive" } },
              { email: { contains: params.search, mode: "insensitive" } },
              { jobTitle: { contains: params.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      customer: { select: { id: true, name: true, company: true } },
    },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
  });
}

export async function createContact(
  ctx: TenantAuthContext,
  data: {
    customerId: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    jobTitle?: string;
    department?: string;
    isPrimary?: boolean;
    notes?: string;
  }
) {
  requirePermission(ctx, "customers.update");

  const customer = await prisma.customer.findFirst({
    where: { id: data.customerId, organizationId: ctx.organizationId },
    select: { id: true, company: true },
  });
  if (!customer) throw new NotFoundError("Customer not found in organization");

  return prisma.$transaction(async (tx) => {
    if (data.isPrimary) {
      await tx.contact.updateMany({
        where: {
          organizationId: ctx.organizationId,
          customerId: data.customerId,
          isPrimary: true,
        },
        data: { isPrimary: false },
      });
    }

    const contact = await tx.contact.create({
      data: {
        organizationId: ctx.organizationId,
        customerId: data.customerId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.toLowerCase(),
        phone: data.phone || null,
        jobTitle: data.jobTitle || null,
        department: data.department || null,
        isPrimary: Boolean(data.isPrimary),
        notes: data.notes || null,
      },
      include: { customer: { select: { id: true, name: true, company: true } } },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "contact.create",
      entityType: "Contact",
      entityId: contact.id,
      summary: `Added contact ${contact.firstName} ${contact.lastName} to ${customer.company}`,
      tx,
    });

    return contact;
  });
}

export async function updateContact(
  ctx: TenantAuthContext,
  contactId: string,
  data: Partial<{
    customerId: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    jobTitle?: string;
    department?: string;
    isPrimary?: boolean;
    notes?: string;
  }>
) {
  requirePermission(ctx, "customers.update");

  const existing = await prisma.contact.findFirst({
    where: { id: contactId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Contact not found");

  return prisma.$transaction(async (tx) => {
    const targetCustomerId = data.customerId ?? existing.customerId;
    if (data.isPrimary) {
      await tx.contact.updateMany({
        where: {
          organizationId: ctx.organizationId,
          customerId: targetCustomerId,
          isPrimary: true,
          NOT: { id: contactId },
        },
        data: { isPrimary: false },
      });
    }

    return tx.contact.update({
      where: { id: contactId },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.email !== undefined ? { email: data.email.toLowerCase() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle || null } : {}),
        ...(data.department !== undefined ? { department: data.department || null } : {}),
        ...(data.isPrimary !== undefined ? { isPrimary: data.isPrimary } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
      },
      include: { customer: { select: { id: true, name: true, company: true } } },
    });
  });
}

export async function deleteContact(ctx: TenantAuthContext, contactId: string) {
  requirePermission(ctx, "customers.delete");
  const existing = await prisma.contact.findFirst({
    where: { id: contactId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Contact not found");

  await prisma.contact.delete({ where: { id: contactId } });
  return { deleted: true };
}
