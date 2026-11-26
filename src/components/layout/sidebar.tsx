"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Contact2,
  Kanban,
  LayoutDashboard,
  Rocket,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
  UserCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { ClientFlowLogo } from "./clientflow-logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/utils/format";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  adminOnly?: boolean;
  badge?: number;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userName,
  userImage,
  role,
  organizationName,
  permissions,
  badges,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userName: string;
  userImage: string | null;
  role: string;
  organizationName: string;
  permissions: string[];
  badges: {
    leads: number;
    tasks: number;
    notifications: number;
  };
}) {
  const pathname = usePathname();
  const permSet = new Set(permissions);

  const navItems: NavItem[] = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    {
      label: "Leads",
      href: "/leads",
      icon: Users,
      permission: "leads.view",
      badge: badges.leads,
    },
    {
      label: "Customers",
      href: "/customers",
      icon: Building2,
      permission: "customers.view",
    },
    {
      label: "Contacts",
      href: "/contacts",
      icon: Contact2,
      permission: "customers.view",
    },
    {
      label: "Sales Pipeline",
      href: "/pipeline",
      icon: Kanban,
      permission: "deals.view",
    },
    {
      label: "Deals",
      href: "/deals",
      icon: Briefcase,
      permission: "deals.view",
    },
    {
      label: "Tasks",
      href: "/tasks",
      icon: CheckSquare,
      permission: "tasks.view",
      badge: badges.tasks,
    },
    {
      label: "Follow-ups",
      href: "/follow-ups",
      icon: CalendarClock,
      permission: "tasks.view",
    },
    {
      label: "Employees",
      href: "/employees",
      icon: UserCheck,
      permission: "employees.view",
    },
    {
      label: "Teams",
      href: "/teams",
      icon: UsersRound,
      permission: "employees.view",
    },
    {
      label: "Analytics",
      href: "/analytics",
      icon: BarChart3,
      permission: "analytics.view",
    },
    { label: "Activity Log", href: "/activity", icon: Activity },
    {
      label: "Notifications",
      href: "/notifications",
      icon: Bell,
      badge: badges.notifications,
    },
    { label: "Settings", href: "/settings", icon: Settings },
    {
      label: "Admin Panel",
      href: "/admin",
      icon: ShieldCheck,
      adminOnly: true,
    },
  ];

  const visibleItems = navItems.filter((item) => {
    if (item.adminOnly && role !== "ADMIN") return false;
    if (item.permission && role !== "ADMIN" && !permSet.has(item.permission)) {
      return false;
    }
    return true;
  });

  const renderContent = (isMobile = false) => (
    <div className="flex flex-col h-full p-3.5 gap-3">
      <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
        <Link href="/dashboard" onClick={onCloseMobile}>
          <ClientFlowLogo
            collapsed={!isMobile && collapsed}
            tagline={organizationName}
          />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-xl text-muted hover:text-foreground cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-xl clay-card-sm text-muted hover:text-primary cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto space-y-1 pr-0.5" aria-label="Primary navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          const showText = isMobile || !collapsed;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={!showText ? item.label : undefined}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
                active
                  ? "clay-nav-active text-white"
                  : "text-muted hover:text-foreground hover:bg-primary/8 dark:hover:bg-white/5"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                {showText && <span className="truncate">{item.label}</span>}
              </span>
              {showText && item.badge && item.badge > 0 ? (
                <span
                  className={cn(
                    "min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center",
                    active
                      ? "bg-white/25 text-white"
                      : "bg-primary/12 text-primary"
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {(!collapsed || isMobile) && (
        <div className="clay-card-sm p-3.5 text-center space-y-2 bg-gradient-to-br from-primary/10 to-secondary/10">
          <div className="mx-auto w-9 h-9 rounded-xl clay-icon-purple text-white flex items-center justify-center">
            <Rocket className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-foreground">Workspace Active</p>
            <p className="text-[11px] text-muted truncate">{organizationName}</p>
          </div>
        </div>
      )}

      <Link
        href="/settings"
        onClick={onCloseMobile}
        className="clay-card-sm p-2.5 flex items-center gap-2.5 hover:ring-2 hover:ring-primary/25 transition-all"
      >
        <div className="relative shrink-0">
          <Avatar className="h-8 w-8">
            {userImage ? <AvatarImage src={userImage} alt={userName} /> : null}
            <AvatarFallback>{getInitials(userName)}</AvatarFallback>
          </Avatar>
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-surface" />
        </div>
        {(isMobile || !collapsed) && (
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground truncate">{userName}</p>
            <p className="text-[11px] text-muted truncate capitalize">
              {role.toLowerCase()}
            </p>
          </div>
        )}
      </Link>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden lg:flex flex-col shrink-0 transition-all duration-200 p-3 pr-0 no-print",
          collapsed ? "w-[88px]" : "w-[258px]"
        )}
      >
        <div className="clay-card h-[calc(100vh-1.5rem)] sticky top-3 overflow-hidden">
          {renderContent(false)}
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full p-3">
            <div className="clay-card h-full overflow-hidden">
              {renderContent(true)}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
