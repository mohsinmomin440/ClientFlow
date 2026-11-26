import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { errorResponse, okResponse } from "@/lib/utils/api-response";
import { NotFoundError } from "@/lib/utils/errors";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const { id } = await context.params;
    const existing = await prisma.notification.findFirst({
      where: { id, organizationId: ctx.organizationId, userId: ctx.userId },
    });
    if (!existing) throw new NotFoundError("Notification not found");

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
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
    const existing = await prisma.notification.findFirst({
      where: { id, organizationId: ctx.organizationId, userId: ctx.userId },
    });
    if (!existing) throw new NotFoundError("Notification not found");

    await prisma.notification.delete({ where: { id } });
    return okResponse({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
