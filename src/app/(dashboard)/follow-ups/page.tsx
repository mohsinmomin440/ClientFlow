import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listFollowUps } from "@/server/services/follow-up-service";
import { listEmployees } from "@/server/services/employee-service";
import { listLeads } from "@/server/services/lead-service";
import { listCustomers } from "@/server/services/customer-service";
import { FollowUpsClient } from "@/components/tasks/follow-ups-client";

export const dynamic = "force-dynamic";

export default async function FollowUpsPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "tasks.view");

  const [followUps, employees, leadsRes, custRes] = await Promise.all([
    listFollowUps(ctx, { category: "ALL" }),
    listEmployees(ctx),
    listLeads(ctx, { pageSize: 50 }),
    listCustomers(ctx, { pageSize: 50 }),
  ]);

  return (
    <FollowUpsClient
      initialItems={JSON.parse(JSON.stringify(followUps))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      leads={leadsRes.items.map((l) => ({
        id: l.id,
        firstName: l.firstName,
        lastName: l.lastName,
      }))}
      customers={custRes.items.map((c) => ({ id: c.id, company: c.company }))}
      currentEmployeeId={ctx.employeeId}
      canDelete={hasPermission(ctx, "tasks.delete")}
    />
  );
}
