import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { customerNoteSchema } from "@/lib/validations/customer";
import { addCustomerNote } from "@/server/services/customer-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = customerNoteSchema.parse(await request.json());
    const note = await addCustomerNote(ctx, id, body.content);
    return okResponse(note, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
