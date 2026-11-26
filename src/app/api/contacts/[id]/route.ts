import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { updateContactSchema } from "@/lib/validations/customer";
import { deleteContact, updateContact } from "@/server/services/customer-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = updateContactSchema.parse(await request.json());
    const updated = await updateContact(ctx, id, body);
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
    const result = await deleteContact(ctx, id);
    return okResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
