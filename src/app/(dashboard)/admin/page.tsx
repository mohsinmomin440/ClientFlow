import { requireAuthContext } from "@/lib/auth/context";
import { requirePermission } from "@/lib/permissions/check";
import { getAdminOverview } from "@/server/services/admin-service";
import { AdminClient } from "@/components/admin/admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const ctx = await requireAuthContext();
  requirePermission(ctx, "settings.manage");

  const overview = await getAdminOverview(ctx);

  return (
    <AdminClient
      initialData={JSON.parse(JSON.stringify(overview))}
      isSuperAdmin={ctx.platformRole === "SUPER_ADMIN"}
    />
  );
}
