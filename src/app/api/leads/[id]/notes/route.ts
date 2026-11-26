import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { leadNoteSchema } from "@/lib/validations/lead";
import { addLeadNote } from "@/server/services/lead-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = leadNoteSchema.parse(await request.json());
    const note = await addLeadNote(ctx, id, body.content);
    return okResponse(note, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
