import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listEmployees } from "@/server/services/employee-service";
import { listTeams } from "@/server/services/team-service";
import { EmployeesClient } from "@/components/employees/employees-client";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "employees.view");

  const [employees, teams] = await Promise.all([
    listEmployees(ctx),
    listTeams(ctx),
  ]);

  return (
    <EmployeesClient
      initialItems={JSON.parse(JSON.stringify(employees))}
      teams={teams.map((t) => ({ id: t.id, name: t.name }))}
      canCreate={hasPermission(ctx, "employees.create")}
      canEdit={hasPermission(ctx, "employees.update")}
      canDelete={hasPermission(ctx, "employees.delete")}
    />
  );
}
