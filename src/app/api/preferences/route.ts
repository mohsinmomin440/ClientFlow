import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { userPreferenceSchema } from "@/lib/validations/admin";
import { profileUpdateSchema } from "@/lib/validations/auth";
import {
  getUserPreferences,
  updateUserPreferences,
} from "@/server/services/admin-service";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const preferences = await getUserPreferences(ctx.userId);
    return okResponse({
      profile: {
        id: ctx.userId,
        name: ctx.userName,
        email: ctx.userEmail,
        image: ctx.userImage,
        role: ctx.role,
        platformRole: ctx.platformRole,
        organizationName: ctx.organizationName,
      },
      preferences,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const raw = await request.json();

    if (raw.type === "profile") {
      const parsed = profileUpdateSchema.parse(raw.payload);
      const user = await prisma.user.update({
        where: { id: ctx.userId },
        data: {
          name: parsed.name,
          image: parsed.image || null,
        },
        select: { id: true, name: true, email: true, image: true },
      });
      await prisma.employee.updateMany({
        where: { organizationId: ctx.organizationId, userId: ctx.userId },
        data: { fullName: parsed.name, avatarUrl: parsed.image || null },
      });
      return okResponse(user);
    }

    const parsed = userPreferenceSchema.parse(raw.payload ?? raw);
    const updated = await updateUserPreferences(ctx.userId, parsed);
    return okResponse(updated);
  } catch (error) {
    return errorResponse(error);
  }
}
