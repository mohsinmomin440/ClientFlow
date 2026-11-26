import { NextRequest } from "next/server";
import { z } from "zod";
import {
  requireAuthContext,
  switchActiveOrganization,
} from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";

const switchSchema = z.object({
  organizationId: z.string().min(1, "Organization ID is required"),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = switchSchema.parse(await request.json());
    const org = await switchActiveOrganization(
      ctx.userId,
      ctx.sessionId,
      body.organizationId
    );
    return okResponse({ organization: org });
  } catch (error) {
    return errorResponse(error);
  }
}
