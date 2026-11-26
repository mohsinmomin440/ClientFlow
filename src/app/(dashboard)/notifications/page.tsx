import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const ctx = await requireAuthContext();
  const items = await prisma.notification.findMany({
    where: {
      organizationId: ctx.organizationId,
      userId: ctx.userId,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return <NotificationsClient initialItems={JSON.parse(JSON.stringify(items))} />;
}
