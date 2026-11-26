import { NextRequest } from "next/server";
import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { errorResponse, okResponse } from "@/lib/utils/api-response";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    const unreadOnly = request.nextUrl.searchParams.get("unread") === "true";

    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          organizationId: ctx.organizationId,
          userId: ctx.userId,
          ...(unreadOnly ? { isRead: false } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notification.count({
        where: {
          organizationId: ctx.organizationId,
          userId: ctx.userId,
          isRead: false,
        },
      }),
    ]);

    return okResponse({ items, unreadCount });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuthContext(request.headers);
    await prisma.notification.updateMany({
      where: {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
    return okResponse({ markedAllRead: true });
  } catch (error) {
    return errorResponse(error);
  }
}
