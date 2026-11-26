import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { moveDealStageSchema } from "@/lib/validations/deal";
import { moveDealStage } from "@/server/services/deal-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = moveDealStageSchema.parse(await request.json());
    const updated = await moveDealStage(ctx, id, body);
    return okResponse(updated);
  } catch (error) {
    return errorResponse(error);
  }
}
