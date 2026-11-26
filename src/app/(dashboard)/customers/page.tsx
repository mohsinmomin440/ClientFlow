import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listCustomers } from "@/server/services/customer-service";
import { listEmployees } from "@/server/services/employee-service";
import { CustomersClient } from "@/components/customers/customers-client";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "customers.view");

  const [custRes, employees] = await Promise.all([
    listCustomers(ctx, { page: 1, pageSize: 15 }),
    listEmployees(ctx),
  ]);

  return (
    <CustomersClient
      initialItems={JSON.parse(JSON.stringify(custRes.items))}
      initialTotal={custRes.total}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      canCreate={hasPermission(ctx, "customers.create")}
      canDelete={hasPermission(ctx, "customers.delete")}
      canExport={hasPermission(ctx, "reports.export")}
    />
  );
}
