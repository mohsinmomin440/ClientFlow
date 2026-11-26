"use client";

import * as React from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "./sidebar";
import { GlobalSearch } from "./global-search";
import { NotificationDropdown } from "./notification-dropdown";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { OrgOption, UserDropdown } from "./user-dropdown";

export interface AppShellUserProps {
  userName: string;
  userEmail: string;
  userImage: string | null;
  role: string;
  platformRole: string;
  organizationId: string;
  organizationName: string;
  organizations: OrgOption[];
  permissions: string[];
  badges: {
    leads: number;
    tasks: number;
    notifications: number;
  };
}

export function AppShell({
  shellData,
  children,
}: {
  shellData: AppShellUserProps;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="min-h-screen flex">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        userName={shellData.userName}
        userImage={shellData.userImage}
        role={shellData.role}
        organizationName={shellData.organizationName}
        permissions={shellData.permissions}
        badges={shellData.badges}
      />

      <div className="flex-1 min-w-0 flex flex-col p-3 lg:p-5 gap-5">
        <header className="flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-10 w-10 rounded-xl clay-card-sm flex items-center justify-center text-foreground cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <GlobalSearch />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <NotificationDropdown
              initialUnreadCount={shellData.badges.notifications}
            />
            <ThemeToggle />
            <UserDropdown
              userName={shellData.userName}
              userEmail={shellData.userEmail}
              userImage={shellData.userImage}
              role={shellData.role}
              platformRole={shellData.platformRole}
              activeOrganizationId={shellData.organizationId}
              organizations={shellData.organizations}
            />
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
