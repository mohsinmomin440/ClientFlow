import { LeadSource, LeadStatus, Prisma, Priority } from "@prisma/client";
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
import { notifyEmployeeIfLinked } from "@/server/services/notification-service";

export interface LeadListFilters {
  search?: string;
  status?: LeadStatus;
  source?: LeadSource;
  priority?: Priority;
  assignedToId?: string;
  page?: number;
  pageSize?: number;
  sortBy?: "createdAt" | "updatedAt" | "estimatedValue" | "firstName";
  sortOrder?: "asc" | "desc";
}

async function assertEmployeeInOrg(organizationId: string, employeeId?: string | null) {
  if (!employeeId) return;
  const exists = await prisma.employee.findFirst({
    where: { id: employeeId, organizationId },
    select: { id: true },
  });
  if (!exists) {
    throw new NotFoundError("Assigned employee does not exist in this organization");
  }
}

async function assertTeamInOrg(organizationId: string, teamId?: string | null) {
  if (!teamId) return;
  const exists = await prisma.team.findFirst({
    where: { id: teamId, organizationId },
    select: { id: true },
  });
  if (!exists) {
    throw new NotFoundError("Selected team does not exist in this organization");
  }
}

export async function listLeads(ctx: TenantAuthContext, filters: LeadListFilters = {}) {
  requirePermission(ctx, "leads.view");

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const scopeWhere = buildAssigneeScopeWhere(ctx, true);

  const where: Prisma.LeadWhereInput = {
    AND: [
      { organizationId: ctx.organizationId },
      scopeWhere,
      filters.status ? { status: filters.status } : {},
      filters.source ? { source: filters.source } : {},
      filters.priority ? { priority: filters.priority } : {},
      filters.assignedToId ? { assignedToId: filters.assignedToId } : {},
      filters.search
        ? {
            OR: [
              { firstName: { contains: filters.search, mode: "insensitive" } },
              { lastName: { contains: filters.search, mode: "insensitive" } },
              { email: { contains: filters.search, mode: "insensitive" } },
              { company: { contains: filters.search, mode: "insensitive" } },
              { phone: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const sortBy = filters.sortBy ?? "createdAt";
  const sortOrder = filters.sortOrder ?? "desc";

  const [items, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      include: {
        assignedTo: {
          select: { id: true, fullName: true, avatarUrl: true, jobTitle: true },
        },
        team: { select: { id: true, name: true } },
      },
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.lead.count({ where }),
  ]);

  return {
    items: items.map((l) => ({
      ...l,
      estimatedValue: Number(l.estimatedValue),
    })),
    total,
    page,
    pageSize,
  };
}

export async function getLeadById(ctx: TenantAuthContext, leadId: string) {
  requirePermission(ctx, "leads.view");

  const lead = await prisma.lead.findFirst({
    where: { id: leadId, organizationId: ctx.organizationId },
    include: {
      assignedTo: {
        select: { id: true, fullName: true, email: true, jobTitle: true, avatarUrl: true },
      },
      createdBy: { select: { id: true, fullName: true } },
      team: { select: { id: true, name: true } },
      convertedCustomer: { select: { id: true, name: true, company: true } },
      leadNotes: {
        include: { author: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
      activities: {
        include: { actor: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
      deals: {
        include: { stage: { select: { id: true, name: true, color: true } } },
        orderBy: { createdAt: "desc" },
      },
      tasks: {
        include: { assignedTo: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "desc" },
      },
      followUps: {
        include: { assignedTo: { select: { id: true, fullName: true } } },
        orderBy: { scheduledAt: "asc" },
      },
    },
  });

  if (!lead) {
    throw new NotFoundError("Lead not found");
  }

  if (!canAccessScopedRecord(ctx, lead)) {
    throw new ForbiddenError("You do not have access to this lead");
  }

  return {
    ...lead,
    estimatedValue: Number(lead.estimatedValue),
    deals: lead.deals.map((d) => ({ ...d, value: Number(d.value) })),
  };
}

export async function createLead(
  ctx: TenantAuthContext,
  data: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    company?: string;
    jobTitle?: string;
    source: LeadSource;
    industry?: string;
    status: LeadStatus;
    priority: Priority;
    assignedToId?: string | null;
    teamId?: string | null;
    estimatedValue: number;
    notes?: string;
  }
) {
  requirePermission(ctx, "leads.create");
  await assertEmployeeInOrg(ctx.organizationId, data.assignedToId);
  await assertTeamInOrg(ctx.organizationId, data.teamId);

  const assigneeId = data.assignedToId ?? ctx.employeeId ?? null;

  const lead = await prisma.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        organizationId: ctx.organizationId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.toLowerCase(),
        phone: data.phone || null,
        company: data.company || null,
        jobTitle: data.jobTitle || null,
        source: data.source,
        industry: data.industry || null,
        status: data.status,
        priority: data.priority,
        assignedToId: assigneeId,
        teamId: data.teamId || null,
        estimatedValue: data.estimatedValue,
        notes: data.notes || null,
        createdById: ctx.employeeId,
      },
      include: {
        assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    });

    await tx.leadActivity.create({
      data: {
        organizationId: ctx.organizationId,
        leadId: created.id,
        actorId: ctx.employeeId,
        type: "CREATED",
        description: `Lead created by ${ctx.userName}`,
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "lead.create",
      entityType: "Lead",
      entityId: created.id,
      summary: `New lead added: ${created.firstName} ${created.lastName}${created.company ? ` (${created.company})` : ""}`,
      tx,
    });

    await notifyEmployeeIfLinked({
      organizationId: ctx.organizationId,
      employeeId: created.assignedToId,
      type: "LEAD_ASSIGNED",
      title: `New Lead Assigned: ${created.firstName} ${created.lastName}`,
      message: `${ctx.userName} assigned ${created.firstName} ${created.lastName} to you.`,
      link: `/leads/${created.id}`,
      excludeUserId: ctx.userId,
      tx,
    });

    return created;
  });

  return { ...lead, estimatedValue: Number(lead.estimatedValue) };
}

export async function updateLead(
  ctx: TenantAuthContext,
  leadId: string,
  data: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    company?: string;
    jobTitle?: string;
    source: LeadSource;
    industry?: string;
    status: LeadStatus;
    priority: Priority;
    assignedToId?: string | null;
    teamId?: string | null;
    estimatedValue: number;
    notes?: string;
  }>
) {
  requirePermission(ctx, "leads.update");

  const existing = await prisma.lead.findFirst({
    where: { id: leadId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Lead not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have permission to update this lead");
  }

  if (data.assignedToId !== undefined && data.assignedToId !== existing.assignedToId) {
    requirePermission(ctx, "leads.assign");
    await assertEmployeeInOrg(ctx.organizationId, data.assignedToId);
  }
  if (data.teamId !== undefined) {
    await assertTeamInOrg(ctx.organizationId, data.teamId);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.lead.update({
      where: { id: leadId },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.email !== undefined ? { email: data.email.toLowerCase() } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.company !== undefined ? { company: data.company || null } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle || null } : {}),
        ...(data.source !== undefined ? { source: data.source } : {}),
        ...(data.industry !== undefined ? { industry: data.industry || null } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.assignedToId !== undefined ? { assignedToId: data.assignedToId } : {}),
        ...(data.teamId !== undefined ? { teamId: data.teamId } : {}),
        ...(data.estimatedValue !== undefined ? { estimatedValue: data.estimatedValue } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
      },
      include: {
        assignedTo: { select: { id: true, fullName: true, avatarUrl: true } },
      },
    });

    const changes: string[] = [];
    if (data.status && data.status !== existing.status) {
      changes.push(`Status changed from ${existing.status} to ${data.status}`);
    }
    if (data.assignedToId !== undefined && data.assignedToId !== existing.assignedToId) {
      changes.push("Lead assignee updated");
      await notifyEmployeeIfLinked({
        organizationId: ctx.organizationId,
        employeeId: data.assignedToId,
        type: "LEAD_ASSIGNED",
        title: `Lead Assigned: ${record.firstName} ${record.lastName}`,
        message: `${ctx.userName} assigned this lead to you.`,
        link: `/leads/${record.id}`,
        excludeUserId: ctx.userId,
        tx,
      });
    }

    if (changes.length > 0) {
      await tx.leadActivity.create({
        data: {
          organizationId: ctx.organizationId,
          leadId: record.id,
          actorId: ctx.employeeId,
          type: "UPDATED",
          description: changes.join("; "),
        },
      });
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "lead.update",
      entityType: "Lead",
      entityId: record.id,
      summary: `Updated lead ${record.firstName} ${record.lastName}`,
      tx,
    });

    return record;
  });

  return { ...updated, estimatedValue: Number(updated.estimatedValue) };
}

export async function bulkUpdateLeads(
  ctx: TenantAuthContext,
  input: {
    leadIds: string[];
    status?: LeadStatus;
    assignedToId?: string | null;
  }
) {
  requirePermission(ctx, "leads.update");
  if (input.assignedToId !== undefined) {
    requirePermission(ctx, "leads.assign");
    await assertEmployeeInOrg(ctx.organizationId, input.assignedToId);
  }

  const scopeWhere = buildAssigneeScopeWhere(ctx, true);
  const eligible = await prisma.lead.findMany({
    where: {
      AND: [
        { id: { in: input.leadIds } },
        { organizationId: ctx.organizationId },
        scopeWhere,
      ],
    },
    select: { id: true },
  });

  if (eligible.length === 0) {
    throw new NotFoundError("No eligible leads found for bulk update");
  }

  const eligibleIds = eligible.map((l) => l.id);

  await prisma.$transaction(async (tx) => {
    await tx.lead.updateMany({
      where: {
        id: { in: eligibleIds },
        organizationId: ctx.organizationId,
      },
      data: {
        ...(input.status ? { status: input.status } : {}),
        ...(input.assignedToId !== undefined ? { assignedToId: input.assignedToId } : {}),
      },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "lead.bulk_update",
      entityType: "Lead",
      summary: `Bulk updated ${eligibleIds.length} leads`,
      metadata: { count: eligibleIds.length, status: input.status ?? null },
      tx,
    });
  });

  return { updatedCount: eligibleIds.length };
}

export async function deleteLead(ctx: TenantAuthContext, leadId: string) {
  requirePermission(ctx, "leads.delete");

  const existing = await prisma.lead.findFirst({
    where: { id: leadId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Lead not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have permission to delete this lead");
  }

  await prisma.$transaction(async (tx) => {
    await tx.lead.delete({
      where: { id: leadId },
    });

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "lead.delete",
      entityType: "Lead",
      entityId: leadId,
      summary: `Deleted lead ${existing.firstName} ${existing.lastName}`,
      tx,
    });
  });

  return { deleted: true };
}

export async function addLeadNote(
  ctx: TenantAuthContext,
  leadId: string,
  content: string
) {
  requirePermission(ctx, "leads.update");

  const existing = await prisma.lead.findFirst({
    where: { id: leadId, organizationId: ctx.organizationId },
  });
  if (!existing) throw new NotFoundError("Lead not found");
  if (!canAccessScopedRecord(ctx, existing)) {
    throw new ForbiddenError("You do not have access to this lead");
  }

  return prisma.$transaction(async (tx) => {
    const note = await tx.leadNote.create({
      data: {
        organizationId: ctx.organizationId,
        leadId,
        authorId: ctx.employeeId,
        content,
      },
      include: {
        author: { select: { id: true, fullName: true } },
      },
    });

    await tx.leadActivity.create({
      data: {
        organizationId: ctx.organizationId,
        leadId,
        actorId: ctx.employeeId,
        type: "NOTE_ADDED",
        description: "Added a note to lead",
      },
    });

    return note;
  });
}

export async function convertLeadToCustomer(
  ctx: TenantAuthContext,
  leadId: string,
  options: {
    customerType: "ENTERPRISE" | "MID_MARKET" | "SMB" | "STARTUP" | "INDIVIDUAL";
    createDeal?: boolean;
    dealTitle?: string;
    dealValue?: number;
  }
) {
  requirePermission(ctx, "leads.update");
  requirePermission(ctx, "customers.create");
  if (options.createDeal) {
    requirePermission(ctx, "deals.create");
  }

  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({
      where: { id: leadId, organizationId: ctx.organizationId },
    });

    if (!lead) throw new NotFoundError("Lead not found");
    if (!canAccessScopedRecord(ctx, lead)) {
      throw new ForbiddenError("You do not have permission to convert this lead");
    }

    if (lead.convertedCustomerId) {
      const existingCustomer = await tx.customer.findFirst({
        where: { id: lead.convertedCustomerId, organizationId: ctx.organizationId },
      });
      if (existingCustomer) {
        return { customer: existingCustomer, deal: null, alreadyConverted: true };
      }
    }

    const companyName = lead.company?.trim() || `${lead.firstName} ${lead.lastName}`;
    // Prevent duplicate customer creation by matching org + email
    let customer = await tx.customer.findFirst({
      where: {
        organizationId: ctx.organizationId,
        email: lead.email.toLowerCase(),
      },
    });

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          organizationId: ctx.organizationId,
          name: companyName,
          email: lead.email.toLowerCase(),
          phone: lead.phone,
          company: companyName,
          industry: lead.industry,
          customerType: options.customerType,
          assignedToId: lead.assignedToId ?? ctx.employeeId,
          notes: lead.notes,
          convertedFromLeadId: lead.id,
        },
      });

      await tx.contact.create({
        data: {
          organizationId: ctx.organizationId,
          customerId: customer.id,
          firstName: lead.firstName,
          lastName: lead.lastName,
          email: lead.email.toLowerCase(),
          phone: lead.phone,
          jobTitle: lead.jobTitle,
          isPrimary: true,
        },
      });
    }

    await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: "CONVERTED",
        convertedCustomerId: customer.id,
        convertedAt: new Date(),
      },
    });

    await tx.leadActivity.create({
      data: {
        organizationId: ctx.organizationId,
        leadId: lead.id,
        actorId: ctx.employeeId,
        type: "CONVERTED",
        description: `Lead converted to customer "${customer.company}"`,
      },
    });

    let deal = null;
    if (options.createDeal) {
      const pipeline = await tx.pipeline.findFirst({
        where: { organizationId: ctx.organizationId, isDefault: true },
        include: { stages: { orderBy: { position: "asc" } } },
      });
      const initialStage =
        pipeline?.stages.find((s) => s.slug === "qualified") ??
        pipeline?.stages[0];

      if (pipeline && initialStage) {
        deal = await tx.deal.create({
          data: {
            organizationId: ctx.organizationId,
            title: options.dealTitle?.trim() || `${customer.company} — CRM Deal`,
            value: options.dealValue ?? Number(lead.estimatedValue),
            customerId: customer.id,
            leadId: lead.id,
            assignedToId: lead.assignedToId ?? ctx.employeeId,
            pipelineId: pipeline.id,
            stageId: initialStage.id,
            probability: initialStage.probability,
            status: "OPEN",
          },
        });

        await tx.dealActivity.create({
          data: {
            organizationId: ctx.organizationId,
            dealId: deal.id,
            actorId: ctx.employeeId,
            type: "CREATED",
            description: `Deal created from converted lead ${lead.firstName} ${lead.lastName}`,
            toStageId: initialStage.id,
          },
        });
      }
    }

    await recordActivityLog({
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      actorName: ctx.userName,
      action: "lead.convert",
      entityType: "Lead",
      entityId: lead.id,
      summary: `Converted lead ${lead.firstName} ${lead.lastName} to customer ${customer.company}`,
      tx,
    });

    return { customer, deal, alreadyConverted: false };
  });
}

export async function exportLeadsCsv(ctx: TenantAuthContext, filters: LeadListFilters = {}) {
  requirePermission(ctx, "leads.view");
  requirePermission(ctx, "reports.export");

  const { items } = await listLeads(ctx, { ...filters, page: 1, pageSize: 100 });
  const headers = [
    "First Name",
    "Last Name",
    "Email",
    "Phone",
    "Company",
    "Job Title",
    "Source",
    "Status",
    "Priority",
    "Estimated Value",
    "Assigned To",
    "Created At",
  ];

  const rows = items.map((l) => [
    l.firstName,
    l.lastName,
    l.email,
    l.phone ?? "",
    l.company ?? "",
    l.jobTitle ?? "",
    l.source,
    l.status,
    l.priority,
    l.estimatedValue,
    l.assignedTo?.fullName ?? "Unassigned",
    l.createdAt.toISOString(),
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}
