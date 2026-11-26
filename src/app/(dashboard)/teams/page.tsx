import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listTeams } from "@/server/services/team-service";
import { listEmployees } from "@/server/services/employee-service";
import { TeamsClient } from "@/components/employees/teams-client";

export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "employees.view");

  const [teams, employees] = await Promise.all([
    listTeams(ctx),
    listEmployees(ctx),
  ]);

  return (
    <TeamsClient
      initialTeams={JSON.parse(JSON.stringify(teams))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      canManage={
        hasPermission(ctx, "employees.create") ||
        hasPermission(ctx, "employees.update")
      }
      canDelete={hasPermission(ctx, "employees.delete")}
    />
  );
}
