import { requireAuthContext } from "@/lib/auth/context";
import { getLeadById } from "@/server/services/lead-service";
import { listEmployees } from "@/server/services/employee-service";
import { LeadDetailClient } from "@/components/leads/lead-detail-client";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAuthContext();
  const { id } = await params;
  const [lead, employees] = await Promise.all([
    getLeadById(ctx, id),
    listEmployees(ctx),
  ]);

  return (
    <LeadDetailClient
      initialLead={JSON.parse(JSON.stringify(lead))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
    />
  );
}
