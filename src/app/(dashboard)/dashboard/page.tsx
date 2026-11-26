import { requireAuthContext } from "@/lib/auth/context";
import { getDashboardData } from "@/server/services/analytics-service";
import {
  DashboardClient,
  DashboardPayload,
} from "@/components/dashboard/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await requireAuthContext();
  const raw = await getDashboardData(ctx, { range: "30D" });
  const serialized: DashboardPayload = JSON.parse(JSON.stringify(raw));
  const firstName = ctx.userName.split(" ")[0] || ctx.userName;

  return <DashboardClient firstName={firstName} initialData={serialized} />;
}
