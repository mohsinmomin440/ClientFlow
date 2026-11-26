"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  ChevronDown,
  LogOut,
  Settings,
  Shield,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/lib/auth/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getInitials } from "@/lib/utils/format";

export interface OrgOption {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export function UserDropdown({
  userName,
  userEmail,
  userImage,
  role,
  platformRole,
  activeOrganizationId,
  organizations,
}: {
  userName: string;
  userEmail: string;
  userImage: string | null;
  role: string;
  platformRole: string;
  activeOrganizationId: string;
  organizations: OrgOption[];
}) {
  const router = useRouter();
  const [switching, setSwitching] = React.useState(false);

  async function handleSwitchOrg(organizationId: string) {
    if (organizationId === activeOrganizationId || switching) return;
    setSwitching(true);
    try {
      const res = await fetch("/api/organizations/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to switch organization");
        return;
      }
      toast.success(`Switched to ${json.data.organization.name}`);
      router.refresh();
    } catch {
      toast.error("Failed to switch workspace");
    } finally {
      setSwitching(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-full clay-card-sm pl-1.5 pr-2.5 py-1 hover:ring-2 hover:ring-primary/30 transition-all cursor-pointer"
        >
          <div className="relative">
            <Avatar className="h-7 w-7">
              {userImage ? <AvatarImage src={userImage} alt={userName} /> : null}
              <AvatarFallback>{getInitials(userName)}</AvatarFallback>
            </Avatar>
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-surface" />
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-muted" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="px-2.5 py-2">
          <p className="text-xs font-bold text-foreground truncate">{userName}</p>
          <p className="text-[11px] text-muted truncate">{userEmail}</p>
          <span className="inline-block mt-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
            {role}
            {platformRole === "SUPER_ADMIN" ? " · SUPER ADMIN" : ""}
          </span>
        </div>

        {organizations.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            {organizations.map((org) => (
              <DropdownMenuItem
                key={org.id}
                onClick={() => void handleSwitchOrg(org.id)}
                className="justify-between"
              >
                <span className="flex items-center gap-2 truncate">
                  <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="truncate">{org.name}</span>
                </span>
                {org.id === activeOrganizationId && (
                  <Check className="w-3.5 h-3.5 text-success shrink-0" />
                )}
              </DropdownMenuItem>
            ))}
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/settings")}>
          <User className="w-3.5 h-3.5" />
          Profile & Preferences
        </DropdownMenuItem>
        {role === "ADMIN" && (
          <DropdownMenuItem onClick={() => router.push("/admin")}>
            <Settings className="w-3.5 h-3.5" />
            Admin Panel
          </DropdownMenuItem>
        )}
        {platformRole === "SUPER_ADMIN" && (
          <DropdownMenuItem onClick={() => router.push("/admin/platform")}>
            <Shield className="w-3.5 h-3.5 text-primary" />
            Platform Administration
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => void handleSignOut()}
          className="text-danger focus:text-danger focus:bg-danger/10"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
