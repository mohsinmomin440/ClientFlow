import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { updateFollowUpSchema } from "@/lib/validations/follow-up";
import {
  deleteFollowUp,
  updateFollowUp,
} from "@/server/services/follow-up-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = updateFollowUpSchema.parse(await request.json());
    const updated = await updateFollowUp(ctx, id, body);
    return okResponse(updated);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const result = await deleteFollowUp(ctx, id);
    return okResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
