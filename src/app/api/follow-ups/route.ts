import { FollowUpType } from "@prisma/client";
import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { createFollowUpSchema } from "@/lib/validations/follow-up";
import {
  createFollowUp,
  FollowUpCategory,
  listFollowUps,
} from "@/server/services/follow-up-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const sp = request.nextUrl.searchParams;
    const items = await listFollowUps(ctx, {
      category: (sp.get("category") as FollowUpCategory) || "ALL",
      type: (sp.get("type") as FollowUpType) || undefined,
      search: sp.get("search") || undefined,
    });
    return okResponse(items);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const body = createFollowUpSchema.parse(await request.json());
    const created = await createFollowUp(ctx, body);
    return okResponse(created, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
