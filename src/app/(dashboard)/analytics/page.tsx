import { requireAuthContext } from "@/lib/auth/context";
import { hasPermission, requirePermission } from "@/lib/permissions/check";
import { getAnalyticsReport } from "@/server/services/analytics-service";
import { AnalyticsClient } from "@/components/analytics/analytics-client";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "analytics.view");

  const report = await getAnalyticsReport(ctx, { range: "30D" });

  return (
    <AnalyticsClient
      initialReport={JSON.parse(JSON.stringify(report))}
      canExport={hasPermission(ctx, "reports.export")}
    />
  );
}
