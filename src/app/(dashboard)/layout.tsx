import { redirect } from "next/navigation";
import { getOptionalSessionContext } from "@/lib/auth/context";
import { prisma } from "@/lib/db/prisma";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getOptionalSessionContext();
  if (!ctx) {
    redirect("/login");
  }

  const [memberships, leadCount, taskCount, unreadNotifications] =
    await Promise.all([
      prisma.organizationMember.findMany({
        where: { userId: ctx.userId, isActive: true },
        include: {
          organization: {
            select: { id: true, name: true, slug: true, status: true },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.lead.count({
        where: {
          organizationId: ctx.organizationId,
          status: { in: ["NEW", "CONTACTED"] },
        },
      }),
      prisma.task.count({
        where: {
          organizationId: ctx.organizationId,
          status: { in: ["PENDING", "IN_PROGRESS"] },
        },
      }),
      prisma.notification.count({
        where: {
          organizationId: ctx.organizationId,
          userId: ctx.userId,
          isRead: false,
        },
      }),
    ]);

  return (
    <AppShell
      shellData={{
        userName: ctx.userName,
        userEmail: ctx.userEmail,
        userImage: ctx.userImage,
        role: ctx.role,
        platformRole: ctx.platformRole,
        organizationId: ctx.organizationId,
        organizationName: ctx.organizationName,
        organizations: memberships
          .filter((m) => m.organization.status !== "SUSPENDED")
          .map((m) => ({
            id: m.organization.id,
            name: m.organization.name,
            slug: m.organization.slug,
            role: m.role,
          })),
        permissions: Array.from(ctx.permissions),
        badges: {
          leads: leadCount,
          tasks: taskCount,
          notifications: unreadNotifications,
        },
      }}
    >
      {children}
    </AppShell>
  );
}
