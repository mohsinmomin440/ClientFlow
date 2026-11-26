import { LeadSource, LeadStatus, Priority } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import {
  errorResponse,
  okResponse,
  paginatedResponse,
} from "@/lib/utils/api-response";
import {
  bulkLeadUpdateSchema,
  createLeadSchema,
} from "@/lib/validations/lead";
import {
  bulkUpdateLeads,
  createLead,
  exportLeadsCsv,
  listLeads,
} from "@/server/services/lead-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;

    const filters = {
      search: sp.get("search") || undefined,
      status: (sp.get("status") as LeadStatus) || undefined,
      source: (sp.get("source") as LeadSource) || undefined,
      priority: (sp.get("priority") as Priority) || undefined,
      assignedToId: sp.get("assignedToId") || undefined,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
      sortBy:
        (sp.get("sortBy") as
          | "createdAt"
          | "updatedAt"
          | "estimatedValue"
          | "firstName") || "createdAt",
      sortOrder: (sp.get("sortOrder") as "asc" | "desc") || "desc",
    };

    if (sp.get("format") === "csv") {
      const csv = await exportLeadsCsv(ctx, filters);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="clientflow-leads.csv"`,
        },
      });
    }

    const result = await listLeads(ctx, filters);
    return paginatedResponse(result.items, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = createLeadSchema.parse(await request.json());
    const created = await createLead(ctx, body);
    return okResponse(created, 201);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = bulkLeadUpdateSchema.parse(await request.json());
    const result = await bulkUpdateLeads(ctx, body);
    return okResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
