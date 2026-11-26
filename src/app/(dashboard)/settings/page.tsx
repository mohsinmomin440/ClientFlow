import { requireAuthContext } from "@/lib/auth/context";
import { getUserPreferences } from "@/server/services/admin-service";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requireAuthContext();
  const prefs = await getUserPreferences(ctx.userId);

  return (
    <SettingsClient
      initialProfile={{
        name: ctx.userName,
        email: ctx.userEmail,
        image: ctx.userImage,
        role: ctx.role,
        organizationName: ctx.organizationName,
      }}
      initialPreferences={{
        theme: prefs.theme,
        emailNotifications: prefs.emailNotifications,
        inAppNotifications: prefs.inAppNotifications,
        followUpReminders: prefs.followUpReminders,
        taskReminders: prefs.taskReminders,
        dealUpdates: prefs.dealUpdates,
      }}
    />
  );
}
