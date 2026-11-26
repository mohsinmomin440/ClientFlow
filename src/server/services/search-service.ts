import { prisma } from "@/lib/db/prisma";
import {
  buildAssigneeScopeWhere,
  hasPermission,
  TenantAuthContext,
} from "@/lib/permissions/check";

export async function globalSearch(ctx: TenantAuthContext, rawQuery: string) {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return {
      leads: [],
      customers: [],
      contacts: [],
      deals: [],
      employees: [],
      tasks: [],
    };
  }

  const scope = buildAssigneeScopeWhere(ctx, true);

  const [leads, customers, contacts, deals, employees, tasks] = await Promise.all([
    hasPermission(ctx, "leads.view")
      ? prisma.lead.findMany({
          where: {
            AND: [
              { organizationId: ctx.organizationId },
              scope,
              {
                OR: [
                  { firstName: { contains: query, mode: "insensitive" } },
                  { lastName: { contains: query, mode: "insensitive" } },
                  { email: { contains: query, mode: "insensitive" } },
                  { company: { contains: query, mode: "insensitive" } },
                ],
              },
            ],
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            company: true,
            status: true,
          },
          take: 5,
        })
      : Promise.resolve([]),

    hasPermission(ctx, "customers.view")
      ? prisma.customer.findMany({
          where: {
            organizationId: ctx.organizationId,
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { company: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          },
          select: { id: true, name: true, company: true, customerType: true },
          take: 5,
        })
      : Promise.resolve([]),

    hasPermission(ctx, "customers.view")
      ? prisma.contact.findMany({
          where: {
            organizationId: ctx.organizationId,
            OR: [
              { firstName: { contains: query, mode: "insensitive" } },
              { lastName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            customerId: true,
            customer: { select: { company: true } },
          },
          take: 5,
        })
      : Promise.resolve([]),

    hasPermission(ctx, "deals.view")
      ? prisma.deal.findMany({
          where: {
            organizationId: ctx.organizationId,
            ...(ctx.role === "EMPLOYEE" && ctx.employeeId
              ? { assignedToId: ctx.employeeId }
              : {}),
            title: { contains: query, mode: "insensitive" },
          },
          select: {
            id: true,
            title: true,
            value: true,
            status: true,
            stage: { select: { name: true } },
          },
          take: 5,
        })
      : Promise.resolve([]),

    hasPermission(ctx, "employees.view")
      ? prisma.employee.findMany({
          where: {
            organizationId: ctx.organizationId,
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { jobTitle: { contains: query, mode: "insensitive" } },
            ],
          },
          select: { id: true, fullName: true, jobTitle: true, department: true },
          take: 5,
        })
      : Promise.resolve([]),

    hasPermission(ctx, "tasks.view")
      ? prisma.task.findMany({
          where: {
            AND: [
              { organizationId: ctx.organizationId },
              scope,
              { title: { contains: query, mode: "insensitive" } },
            ],
          },
          select: { id: true, title: true, status: true, priority: true },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  return {
    leads: leads.map((l) => ({
      id: l.id,
      title: `${l.firstName} ${l.lastName}`,
      subtitle: l.company ?? l.status,
      href: `/leads/${l.id}`,
    })),
    customers: customers.map((c) => ({
      id: c.id,
      title: c.company,
      subtitle: `${c.name} · ${c.customerType}`,
      href: `/customers/${c.id}`,
    })),
    contacts: contacts.map((c) => ({
      id: c.id,
      title: `${c.firstName} ${c.lastName}`,
      subtitle: c.customer.company,
      href: `/customers/${c.customerId}`,
    })),
    deals: deals.map((d) => ({
      id: d.id,
      title: d.title,
      subtitle: `${d.stage.name} · $${Number(d.value).toLocaleString()}`,
      href: `/deals/${d.id}`,
    })),
    employees: employees.map((e) => ({
      id: e.id,
      title: e.fullName,
      subtitle: `${e.jobTitle} · ${e.department}`,
      href: `/employees`,
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      subtitle: `${t.status} · ${t.priority}`,
      href: `/tasks`,
    })),
  };
}
