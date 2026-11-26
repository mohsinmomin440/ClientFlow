import { CustomerType, LeadSource } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import {
  DateRangePreset,
  exportAnalyticsCsv,
  getAnalyticsReport,
  getDashboardData,
} from "@/server/services/analytics-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;
    const mode = sp.get("mode") || "report";

    const range = (sp.get("range") as DateRangePreset) || "30D";
    const from = sp.get("from") || undefined;
    const to = sp.get("to") || undefined;

    if (mode === "dashboard") {
      const data = await getDashboardData(ctx, { range, from, to });
      return okResponse(data);
    }

    const filters = {
      range,
      from,
      to,
      employeeId: sp.get("employeeId") || undefined,
      teamId: sp.get("teamId") || undefined,
      source: (sp.get("source") as LeadSource) || undefined,
      stageId: sp.get("stageId") || undefined,
      customerType: (sp.get("customerType") as CustomerType) || undefined,
    };

    if (sp.get("format") === "csv") {
      const csv = await exportAnalyticsCsv(ctx, filters);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="clientflow-analytics.csv"`,
        },
      });
    }

    const report = await getAnalyticsReport(ctx, filters);
    return okResponse(report);
  } catch (error) {
    return errorResponse(error);
  }
}
