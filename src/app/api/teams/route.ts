import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { createTeamSchema } from "@/lib/validations/employee";
import { createTeam, listTeams } from "@/server/services/team-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const teams = await listTeams(ctx);
    return okResponse(teams);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = createTeamSchema.parse(await request.json());
    const team = await createTeam(ctx, body);
    return okResponse(team, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
