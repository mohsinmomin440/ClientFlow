"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Building2, KeyRound, Palette, Plus, Save, User } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/auth-client";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function SettingsClient({
  initialProfile,
  initialPreferences,
}: {
  initialProfile: {
    name: string;
    email: string;
    image: string | null;
    role: string;
    organizationName: string;
  };
  initialPreferences: {
    theme: string;
    emailNotifications: boolean;
    inAppNotifications: boolean;
    followUpReminders: boolean;
    taskReminders: boolean;
    dealUpdates: boolean;
  };
}) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [name, setName] = React.useState(initialProfile.name);
  const [image, setImage] = React.useState(initialProfile.image ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [prefs, setPrefs] = React.useState(initialPreferences);
  const [savingPrefs, setSavingPrefs] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [changingPassword, setChangingPassword] = React.useState(false);

  const [newOrgName, setNewOrgName] = React.useState("");
  const [newOrgIndustry, setNewOrgIndustry] = React.useState("");
  const [creatingOrg, setCreatingOrg] = React.useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "profile",
          payload: { name, image },
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to update profile");
        return;
      }
      toast.success("Profile updated");
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "preferences", payload: prefs }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to save preferences");
        return;
      }
      setTheme(prefs.theme);
      toast.success("Preferences saved");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setChangingPassword(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (res.error) {
        toast.error(res.error.message || "Failed to change password");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password updated successfully");
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setCreatingOrg(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newOrgName.trim(),
          industry: newOrgIndustry.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || "Failed to create workspace");
        return;
      }
      setNewOrgName("");
      setNewOrgIndustry("");
      toast.success(`Switched to new workspace "${json.data.name}"`);
      router.refresh();
    } finally {
      setCreatingOrg(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Preferences"
        description={`Personal profile, password security, theme preferences, and workspaces (${initialProfile.organizationName}).`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={saveProfile} className="clay-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <User className="w-4 h-4 text-primary" />
            Profile Management
          </div>
          <div className="space-y-1.5">
            <Label>Full Name</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Email Address</Label>
            <Input value={initialProfile.email} disabled />
          </div>
          <div className="space-y-1.5">
            <Label>Avatar Image URL (Optional)</Label>
            <Input
              placeholder="https://..."
              value={image}
              onChange={(e) => setImage(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={savingProfile}>
            <Save className="w-4 h-4" />
            {savingProfile ? "Saving..." : "Save Profile"}
          </Button>
        </form>

        <form onSubmit={handlePasswordChange} className="clay-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <KeyRound className="w-4 h-4 text-primary" />
            Security &amp; Password
          </div>
          <div className="space-y-1.5">
            <Label>Current Password</Label>
            <Input
              required
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>New Password</Label>
            <Input
              required
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" disabled={changingPassword}>
            {changingPassword ? "Updating..." : "Update Password"}
          </Button>
        </form>

        <form onSubmit={savePreferences} className="clay-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Palette className="w-4 h-4 text-primary" />
            Theme &amp; Notification Preferences
          </div>
          <div className="space-y-1.5">
            <Label>Appearance Theme</Label>
            <Select
              value={prefs.theme}
              onValueChange={(v) => setPrefs((p) => ({ ...p, theme: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Soft Lavender Light</SelectItem>
                <SelectItem value="dark">Deep Navy Dark</SelectItem>
                <SelectItem value="system">Match System</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="clay-inset rounded-2xl p-4 space-y-3">
            {(
              [
                ["inAppNotifications", "In-app CRM notifications"],
                ["emailNotifications", "Email notifications (via Resend)"],
                ["followUpReminders", "Follow-up reminder alerts"],
                ["taskReminders", "Task deadline warnings"],
                ["dealUpdates", "Deal stage movement alerts"],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-4 text-xs font-semibold"
              >
                <span>{label}</span>
                <Switch
                  checked={prefs[key]}
                  onCheckedChange={(v) =>
                    setPrefs((p) => ({ ...p, [key]: v }))
                  }
                />
              </div>
            ))}
          </div>
          <Button type="submit" disabled={savingPrefs}>
            <Save className="w-4 h-4" />
            {savingPrefs ? "Saving..." : "Save Preferences"}
          </Button>
        </form>

        <form onSubmit={handleCreateOrg} className="clay-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Building2 className="w-4 h-4 text-primary" />
            Create New Company Workspace
          </div>
          <p className="text-xs text-muted">
            Launch an additional isolated organization workspace under your
            account. Switch between organizations anytime from the top-right
            profile menu.
          </p>
          <div className="space-y-1.5">
            <Label>Company Name *</Label>
            <Input
              required
              placeholder="Northstar Ventures"
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Industry</Label>
            <Input
              placeholder="B2B Software"
              value={newOrgIndustry}
              onChange={(e) => setNewOrgIndustry(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={creatingOrg}>
            <Plus className="w-4 h-4" />
            {creatingOrg ? "Creating..." : "Create Organization"}
          </Button>
        </form>
      </div>
    </div>
  );
}
