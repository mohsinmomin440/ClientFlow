import { DealStatus } from "@prisma/client";
import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import {
  errorResponse,
  okResponse,
  paginatedResponse,
} from "@/lib/utils/api-response";
import { createDealSchema } from "@/lib/validations/deal";
import {
  createDeal,
  getPipelineBoard,
  listDeals,
} from "@/server/services/deal-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;

    if (sp.get("view") === "board") {
      const board = await getPipelineBoard(ctx, sp.get("pipelineId") || undefined);
      return okResponse(board);
    }

    const result = await listDeals(ctx, {
      search: sp.get("search") || undefined,
      status: (sp.get("status") as DealStatus) || undefined,
      stageId: sp.get("stageId") || undefined,
      assignedToId: sp.get("assignedToId") || undefined,
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
    });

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
    const body = createDealSchema.parse(await request.json());
    const deal = await createDeal(ctx, body);
    return okResponse(deal, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
