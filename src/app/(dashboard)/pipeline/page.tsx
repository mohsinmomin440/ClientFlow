import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { getPipelineBoard } from "@/server/services/deal-service";
import { listCustomers } from "@/server/services/customer-service";
import { listLeads } from "@/server/services/lead-service";
import { listEmployees } from "@/server/services/employee-service";
import { PipelineBoardClient } from "@/components/pipeline/pipeline-board-client";

export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "deals.view");

  const [board, custRes, leadRes, employees] = await Promise.all([
    getPipelineBoard(ctx),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
    listLeads(ctx, { page: 1, pageSize: 100 }),
    listEmployees(ctx),
  ]);

  return (
    <PipelineBoardClient
      initialBoard={JSON.parse(JSON.stringify(board))}
      customers={custRes.items.map((c) => ({ id: c.id, company: c.company }))}
      leads={leadRes.items.map((l) => ({
        id: l.id,
        firstName: l.firstName,
        lastName: l.lastName,
      }))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      canCreate={hasPermission(ctx, "deals.create")}
    />
  );
}
