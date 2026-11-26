import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { getPipelineBoard, listDeals } from "@/server/services/deal-service";
import { listCustomers } from "@/server/services/customer-service";
import { listLeads } from "@/server/services/lead-service";
import { listEmployees } from "@/server/services/employee-service";
import { DealsClient } from "@/components/pipeline/deals-client";

export const dynamic = "force-dynamic";

export default async function DealsPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "deals.view");

  const [dealsRes, board, custRes, leadRes, employees] = await Promise.all([
    listDeals(ctx, { page: 1, pageSize: 15 }),
    getPipelineBoard(ctx),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
    listLeads(ctx, { page: 1, pageSize: 100 }),
    listEmployees(ctx),
  ]);

  return (
    <DealsClient
      initialItems={JSON.parse(JSON.stringify(dealsRes.items))}
      initialTotal={dealsRes.total}
      stages={board.stages.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        probability: s.probability,
        isWon: s.isWon,
        isLost: s.isLost,
      }))}
      customers={custRes.items.map((c) => ({ id: c.id, company: c.company }))}
      leads={leadRes.items.map((l) => ({
        id: l.id,
        firstName: l.firstName,
        lastName: l.lastName,
      }))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      canCreate={hasPermission(ctx, "deals.create")}
      canDelete={hasPermission(ctx, "deals.delete")}
    />
  );
}
