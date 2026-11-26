import { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function createNotification(params: {
  organizationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  tx?: Prisma.TransactionClient;
}) {
  const db = params.tx ?? prisma;

  const pref = await db.userPreference.findUnique({
    where: { userId: params.userId },
    select: { inAppNotifications: true },
  });

  if (pref && !pref.inAppNotifications) {
    return null;
  }

  return db.notification.create({
    data: {
      organizationId: params.organizationId,
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link ?? null,
    },
  });
}

export async function notifyEmployeeIfLinked(params: {
  organizationId: string;
  employeeId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  excludeUserId?: string;
  tx?: Prisma.TransactionClient;
}) {
  if (!params.employeeId) return null;
  const db = params.tx ?? prisma;
  const employee = await db.employee.findFirst({
    where: { id: params.employeeId, organizationId: params.organizationId },
    select: { userId: true },
  });
  if (!employee?.userId || employee.userId === params.excludeUserId) {
    return null;
  }

  return createNotification({
    organizationId: params.organizationId,
    userId: employee.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link,
    tx: db,
  });
}
