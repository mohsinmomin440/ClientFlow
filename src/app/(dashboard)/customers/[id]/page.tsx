import { requireAuthContext } from "@/lib/auth/context";
import { getCustomerById } from "@/server/services/customer-service";
import { listEmployees } from "@/server/services/employee-service";
import { CustomerDetailClient } from "@/components/customers/customer-detail-client";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAuthContext();
  const { id } = await params;
  const [customer, employees] = await Promise.all([
    getCustomerById(ctx, id),
    listEmployees(ctx),
  ]);

  return (
    <CustomerDetailClient
      initialCustomer={JSON.parse(JSON.stringify(customer))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
    />
  );
}
