import { requireAuthContext } from "@/lib/auth/context";
import { getDealById } from "@/server/services/deal-service";
import { listCustomers } from "@/server/services/customer-service";
import { listLeads } from "@/server/services/lead-service";
import { listEmployees } from "@/server/services/employee-service";
import { DealDetailClient } from "@/components/pipeline/deal-detail-client";

export const dynamic = "force-dynamic";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAuthContext();
  const { id } = await params;
  const [deal, custRes, leadRes, employees] = await Promise.all([
    getDealById(ctx, id),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
    listLeads(ctx, { page: 1, pageSize: 100 }),
    listEmployees(ctx),
  ]);

  return (
    <DealDetailClient
      initialDeal={JSON.parse(JSON.stringify(deal))}
      customers={custRes.items.map((c) => ({ id: c.id, company: c.company }))}
      leads={leadRes.items.map((l) => ({
        id: l.id,
        firstName: l.firstName,
        lastName: l.lastName,
      }))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
    />
  );
}
