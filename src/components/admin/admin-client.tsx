"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  KeyRound,
  MailPlus,
  Save,
  Shield,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils/format";

export interface AdminOverviewData {
  organization: {
    id: string;
    name: string;
    slug: string;
    logo: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    industry: string | null;
    address: string | null;
    plan: string;
    status: string;
    setting: {
      timezone: string;
      dateFormat: string;
      currency: string;
      allowSelfRegistration: boolean;
      emailRemindersEnabled: boolean;
      taskDeadlineHours: number;
    } | null;
  };
  members: {
    id: string;
    role: string;
    isActive: boolean;
    createdAt: string;
    user: { id: string; name: string; email: string; emailVerified: boolean };
  }[];
  invitations: {
    id: string;
    email: string;
    role: string | null;
    status: string;
    expiresAt: string;
    inviter: { name: string };
  }[];
  roles: {
    id: string;
    name: string;
    description: string | null;
    permissionKeys: string[];
  }[];
  permissions: {
    id: string;
    key: string;
    module: string;
    description: string;
  }[];
  emailConfigured: boolean;
}

export function AdminClient({
  initialData,
  isSuperAdmin,
}: {
  initialData: AdminOverviewData;
  isSuperAdmin: boolean;
}) {
  const [data, setData] = React.useState<AdminOverviewData>(initialData);
  const [savingSettings, setSavingSettings] = React.useState(false);

  const [orgForm, setOrgForm] = React.useState({
    name: initialData.organization.name,
    logo: initialData.organization.logo ?? "",
    email: initialData.organization.email ?? "",
    phone: initialData.organization.phone ?? "",
    website: initialData.organization.website ?? "",
    industry: initialData.organization.industry ?? "",
    address: initialData.organization.address ?? "",
    timezone: initialData.organization.setting?.timezone ?? "UTC",
    dateFormat: initialData.organization.setting?.dateFormat ?? "MMM dd, yyyy",
    currency: initialData.organization.setting?.currency ?? "USD",
    allowSelfRegistration:
      initialData.organization.setting?.allowSelfRegistration ?? false,
    emailRemindersEnabled:
      initialData.organization.setting?.emailRemindersEnabled ?? true,
    taskDeadlineHours:
      initialData.organization.setting?.taskDeadlineHours ?? 24,
  });

  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<
    "ADMIN" | "MANAGER" | "EMPLOYEE"
  >("EMPLOYEE");
  const [inviting, setInviting] = React.useState(false);
  const [generatedInviteLink, setGeneratedInviteLink] = React.useState<
    string | null
  >(null);

  const [selectedRoleId, setSelectedRoleId] = React.useState(
    initialData.roles.find((r) => r.name === "MANAGER")?.id ||
      initialData.roles[0]?.id ||
      ""
  );
  const [rolePerms, setRolePerms] = React.useState<Set<string>>(() => {
    const role = initialData.roles.find(
      (r) =>
        r.id ===
        (initialData.roles.find((x) => x.name === "MANAGER")?.id ||
          initialData.roles[0]?.id)
    );
    return new Set(role?.permissionKeys ?? []);
  });
  const [savingPerms, setSavingPerms] = React.useState(false);

  async function refresh() {
    const res = await fetch("/api/admin", { cache: "no-store" });
    const json = await res.json();
    if (json.success) setData(json.data);
  }

  async function saveOrgSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "settings", payload: orgForm }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to save settings");
        return;
      }
      toast.success("Organization settings updated");
      void refresh();
    } finally {
      setSavingSettings(false);
    }
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setGeneratedInviteLink(null);
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to send invitation");
        return;
      }
      setInviteEmail("");
      if (json.data.emailSent) {
        toast.success("Invitation email sent via Resend!");
      } else {
        setGeneratedInviteLink(json.data.inviteLink ?? null);
        toast.success(
          "Invitation created! Resend is not configured, so copy the direct invite link below."
        );
      }
      void refresh();
    } finally {
      setInviting(false);
    }
  }

  async function cancelInvitation(id: string) {
    const res = await fetch(`/api/invitations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (json.success) {
      toast.success("Invitation canceled");
      void refresh();
    }
  }

  async function updateMember(
    memberId: string,
    payload: { role?: string; isActive?: boolean }
  ) {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "member", memberId, payload }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Failed to update member");
      return;
    }
    toast.success("Member updated");
    void refresh();
  }

  function handleSelectRole(roleId: string) {
    setSelectedRoleId(roleId);
    const role = data.roles.find((r) => r.id === roleId);
    setRolePerms(new Set(role?.permissionKeys ?? []));
  }

  function togglePerm(key: string) {
    setRolePerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function savePermissions() {
    setSavingPerms(true);
    try {
      const res = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "role_permissions",
          payload: {
            roleId: selectedRoleId,
            permissionKeys: Array.from(rolePerms),
          },
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to update permissions");
        return;
      }
      toast.success("Role permissions saved");
      void refresh();
    } finally {
      setSavingPerms(false);
    }
  }

  const selectedRole = data.roles.find((r) => r.id === selectedRoleId);
  const groupedPerms = data.permissions.reduce<
    Record<string, typeof data.permissions>
  >((acc, perm) => {
    if (!acc[perm.module]) acc[perm.module] = [];
    acc[perm.module].push(perm);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Admin Panel"
        description={`Configure ${data.organization.name} workspace settings, user access, and RBAC permission matrices.`}
        actions={
          isSuperAdmin ? (
            <Button variant="outline" asChild>
              <Link href="/admin/platform">
                <Shield className="w-4 h-4 text-primary" />
                Platform Super Admin
              </Link>
            </Button>
          ) : undefined
        }
      />

      <Tabs defaultValue="organization">
        <TabsList>
          <TabsTrigger value="organization" className="gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            Organization
          </TabsTrigger>
          <TabsTrigger value="members" className="gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Users &amp; Invites
          </TabsTrigger>
          <TabsTrigger value="permissions" className="gap-1.5">
            <KeyRound className="w-3.5 h-3.5" />
            Permission Matrix
          </TabsTrigger>
        </TabsList>

        {/* Organization Settings */}
        <TabsContent value="organization">
          <form onSubmit={saveOrgSettings} className="clay-card p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Organization Name</Label>
                <Input
                  required
                  value={orgForm.name}
                  onChange={(e) =>
                    setOrgForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Industry</Label>
                <Input
                  value={orgForm.industry}
                  onChange={(e) =>
                    setOrgForm((p) => ({ ...p, industry: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Contact Email</Label>
                <Input
                  type="email"
                  value={orgForm.email}
                  onChange={(e) =>
                    setOrgForm((p) => ({ ...p, email: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  value={orgForm.phone}
                  onChange={(e) =>
                    setOrgForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Input
                  value={orgForm.website}
                  onChange={(e) =>
                    setOrgForm((p) => ({ ...p, website: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Address</Label>
                <Input
                  value={orgForm.address}
                  onChange={(e) =>
                    setOrgForm((p) => ({ ...p, address: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Timezone</Label>
                <Select
                  value={orgForm.timezone}
                  onValueChange={(v) =>
                    setOrgForm((p) => ({ ...p, timezone: v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="America/New_York">
                      America/New_York (EST)
                    </SelectItem>
                    <SelectItem value="America/Los_Angeles">
                      America/Los_Angeles (PST)
                    </SelectItem>
                    <SelectItem value="Europe/London">Europe/London</SelectItem>
                    <SelectItem value="Asia/Kolkata">
                      Asia/Kolkata (IST)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Default Currency</Label>
                <Select
                  value={orgForm.currency}
                  onValueChange={(v) =>
                    setOrgForm((p) => ({ ...p, currency: v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="INR">INR (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="clay-inset rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Email Follow-up Reminders
                  </p>
                  <p className="text-xs text-muted">
                    Dispatch email reminders via Resend when scheduled follow-ups
                    become due ({data.emailConfigured ? "Resend configured" : "RESEND_API_KEY not set"}).
                  </p>
                </div>
                <Switch
                  checked={orgForm.emailRemindersEnabled}
                  onCheckedChange={(v) =>
                    setOrgForm((p) => ({ ...p, emailRemindersEnabled: v }))
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Allow Workspace Self-Registration
                  </p>
                  <p className="text-xs text-muted">
                    Control whether verified domain users can request membership.
                  </p>
                </div>
                <Switch
                  checked={orgForm.allowSelfRegistration}
                  onCheckedChange={(v) =>
                    setOrgForm((p) => ({ ...p, allowSelfRegistration: v }))
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingSettings}>
                <Save className="w-4 h-4" />
                {savingSettings ? "Saving..." : "Save Organization Settings"}
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* Members & Invitations */}
        <TabsContent value="members" className="space-y-5">
          <div className="clay-card p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-foreground">
              Invite New Team Member
            </h3>
            <form
              onSubmit={sendInvite}
              className="flex flex-col sm:flex-row gap-3"
            >
              <Input
                required
                type="email"
                placeholder="colleague@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="flex-1"
              />
              <Select
                value={inviteRole}
                onValueChange={(v) =>
                  setInviteRole(v as "ADMIN" | "MANAGER" | "EMPLOYEE")
                }
              >
                <SelectTrigger className="w-full sm:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">ADMIN</SelectItem>
                  <SelectItem value="MANAGER">MANAGER</SelectItem>
                  <SelectItem value="EMPLOYEE">EMPLOYEE</SelectItem>
                </SelectContent>
              </Select>
              <Button type="submit" disabled={inviting}>
                <MailPlus className="w-4 h-4" />
                {inviting ? "Inviting..." : "Send Invitation"}
              </Button>
            </form>

            {generatedInviteLink && (
              <div className="clay-inset rounded-xl p-3 text-xs space-y-1">
                <p className="font-bold text-warning">
                  Resend API Key Not Configured — Direct Invitation Link:
                </p>
                <code className="block break-all text-primary font-semibold">
                  {generatedInviteLink}
                </code>
              </div>
            )}
          </div>

          <div className="clay-card p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-foreground">
              Organization Members ({data.members.length})
            </h3>
            <div className="space-y-2.5">
              {data.members.map((m) => (
                <div
                  key={m.id}
                  className="clay-inset rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {m.user.name}
                    </p>
                    <p className="text-xs text-muted">{m.user.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Select
                      value={m.role}
                      onValueChange={(v) =>
                        void updateMember(m.id, { role: v })
                      }
                    >
                      <SelectTrigger className="w-36 h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADMIN">ADMIN</SelectItem>
                        <SelectItem value="MANAGER">MANAGER</SelectItem>
                        <SelectItem value="EMPLOYEE">EMPLOYEE</SelectItem>
                      </SelectContent>
                    </Select>
                    <StatusBadge status={m.isActive ? "ACTIVE" : "INACTIVE"} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void updateMember(m.id, { isActive: !m.isActive })
                      }
                    >
                      {m.isActive ? "Deactivate" : "Reactivate"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {data.invitations.length > 0 && (
            <div className="clay-card p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-foreground">
                Invitations
              </h3>
              <div className="space-y-2">
                {data.invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="clay-inset rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-foreground">{inv.email}</p>
                      <p className="text-muted">
                        Role: {inv.role} · Expires {formatDate(inv.expiresAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={inv.status.toUpperCase()} />
                      {inv.status === "pending" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-danger"
                          onClick={() => void cancelInvitation(inv.id)}
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Permission Matrix */}
        <TabsContent value="permissions">
          <div className="clay-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-foreground">
                  Granular Role Permission Matrix
                </h3>
                <p className="text-xs text-muted">
                  Configure module-level actions enforced on every API route and
                  server action.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <Select value={selectedRoleId} onValueChange={handleSelectRole}>
                  <SelectTrigger className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.roles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  disabled={savingPerms || selectedRole?.name === "ADMIN"}
                  onClick={() => void savePermissions()}
                >
                  <Save className="w-4 h-4" />
                  {savingPerms ? "Saving..." : "Save Matrix"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(groupedPerms).map(([moduleName, perms]) => (
                <div key={moduleName} className="clay-inset rounded-2xl p-4 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary">
                    {moduleName}
                  </h4>
                  <div className="space-y-2">
                    {perms.map((perm) => {
                      const checked =
                        selectedRole?.name === "ADMIN" ||
                        rolePerms.has(perm.key);
                      return (
                        <label
                          key={perm.id}
                          className="flex items-start gap-2.5 text-xs cursor-pointer"
                        >
                          <Checkbox
                            disabled={selectedRole?.name === "ADMIN"}
                            checked={checked}
                            onCheckedChange={() => togglePerm(perm.key)}
                          />
                          <div>
                            <span className="font-bold text-foreground block">
                              {perm.key}
                            </span>
                            <span className="text-[11px] text-muted">
                              {perm.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
