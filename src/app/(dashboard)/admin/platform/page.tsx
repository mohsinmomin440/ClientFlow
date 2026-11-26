import { redirect } from "next/navigation";
import { requireAuthContext } from "@/lib/auth/context";
import { getPlatformOverview } from "@/server/services/admin-service";
import { PlatformAdminClient } from "@/components/admin/platform-admin-client";

export const dynamic = "force-dynamic";

export default async function PlatformAdminPage() {
  const ctx = await requireAuthContext();
  if (ctx.platformRole !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  const data = await getPlatformOverview(ctx);
  return <PlatformAdminClient initialData={JSON.parse(JSON.stringify(data))} />;
}
