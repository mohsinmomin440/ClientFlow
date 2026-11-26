import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { updateTeamSchema } from "@/lib/validations/employee";
import { deleteTeam, updateTeam } from "@/server/services/team-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const body = updateTeamSchema.parse(await request.json());
    const updated = await updateTeam(ctx, id, body);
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
    const result = await deleteTeam(ctx, id);
    return okResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
