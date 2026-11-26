import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { listTasks } from "@/server/services/task-service";
import { listEmployees } from "@/server/services/employee-service";
import { listLeads } from "@/server/services/lead-service";
import { listCustomers } from "@/server/services/customer-service";
import { listDeals } from "@/server/services/deal-service";
import { TasksClient } from "@/components/tasks/tasks-client";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "tasks.view");

  const [tasksRes, employees, leadsRes, custRes, dealsRes] = await Promise.all([
    listTasks(ctx, { pageSize: 50 }),
    listEmployees(ctx),
    listLeads(ctx, { pageSize: 50 }),
    listCustomers(ctx, { pageSize: 50 }),
    listDeals(ctx, { pageSize: 50 }),
  ]);

  return (
    <TasksClient
      initialItems={JSON.parse(JSON.stringify(tasksRes.items))}
      employees={employees.map((e) => ({ id: e.id, fullName: e.fullName }))}
      leads={leadsRes.items.map((l) => ({
        id: l.id,
        firstName: l.firstName,
        lastName: l.lastName,
      }))}
      customers={custRes.items.map((c) => ({ id: c.id, company: c.company }))}
      deals={dealsRes.items.map((d) => ({ id: d.id, title: d.title }))}
      currentEmployeeId={ctx.employeeId}
      canDelete={hasPermission(ctx, "tasks.delete")}
    />
  );
}
