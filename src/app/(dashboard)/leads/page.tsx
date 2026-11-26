import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listLeads } from "@/server/services/lead-service";
import { listEmployees } from "@/server/services/employee-service";
import { LeadsClient } from "@/components/leads/leads-client";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "leads.view");

  const [leadsRes, employees] = await Promise.all([
    listLeads(ctx, { page: 1, pageSize: 15 }),
    listEmployees(ctx),
  ]);

  return (
    <LeadsClient
      initialItems={JSON.parse(JSON.stringify(leadsRes.items))}
      initialTotal={leadsRes.total}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      canCreate={hasPermission(ctx, "leads.create")}
      canDelete={hasPermission(ctx, "leads.delete")}
      canAssign={hasPermission(ctx, "leads.assign")}
      canExport={hasPermission(ctx, "reports.export")}
    />
  );
}
