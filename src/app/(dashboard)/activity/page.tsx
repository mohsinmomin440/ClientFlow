import { requireAuthContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { ActivityClient } from "@/components/activity/activity-client";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const ctx = await requireAuthContext();
  const where = {
    organizationId: ctx.organizationId,
    ...(ctx.role === "EMPLOYEE" ? { actorId: ctx.userId } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.activityLog.count({ where }),
  ]);

  return (
    <ActivityClient
      initialItems={JSON.parse(JSON.stringify(items))}
      initialTotal={total}
    />
  );
}
