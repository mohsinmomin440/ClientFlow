import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { updateDealSchema } from "@/lib/validations/deal";
import {
  deleteDeal,
  getDealById,
  updateDeal,
} from "@/server/services/deal-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const deal = await getDealById(ctx, id);
    return okResponse(deal);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = updateDealSchema.parse(await request.json());
    const updated = await updateDeal(ctx, id, body);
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
    const result = await deleteDeal(ctx, id);
    return okResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
