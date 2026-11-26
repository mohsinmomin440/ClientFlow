import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { platformOrgUpdateSchema } from "@/lib/validations/admin";
import {
  getPlatformOverview,
  updatePlatformOrganization,
} from "@/server/services/admin-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const data = await getPlatformOverview(ctx);
    return okResponse(data);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const raw = await request.json();
    const organizationId = z.string().min(1).parse(raw.organizationId);
    const body = platformOrgUpdateSchema.parse(raw.payload);
    const updated = await updatePlatformOrganization(ctx, organizationId, body);
    return okResponse(updated);
  } catch (error) {
    return errorResponse(error);
  }
}
