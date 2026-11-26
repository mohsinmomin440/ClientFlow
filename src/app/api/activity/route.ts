import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { errorResponse, paginatedResponse } from "@/lib/utils/api-response";
import { requirePermission } from "@/lib/permissions/check";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    if (ctx.role === "EMPLOYEE") {
      requirePermission(ctx, "leads.view");
    }

    const sp = request.nextUrl.searchParams;
    const entityType = sp.get("entityType") || undefined;
    const search = sp.get("search") || undefined;
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(100, Math.max(1, Number(sp.get("pageSize") || 25)));

    const where = {
      organizationId: ctx.organizationId,
      ...(ctx.role === "EMPLOYEE" ? { actorId: ctx.userId } : {}),
      ...(entityType ? { entityType } : {}),
      ...(search
        ? {
            OR: [
              { summary: { contains: search, mode: "insensitive" as const } },
              { actorName: { contains: search, mode: "insensitive" as const } },
              { action: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.activityLog.count({ where }),
    ]);

    return paginatedResponse(items, { total, page, pageSize });
  } catch (error) {
    return errorResponse(error);
  }
}
