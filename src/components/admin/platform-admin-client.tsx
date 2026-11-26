"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Building2, DollarSign, Shield, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCompactCurrency, formatDate } from "@/lib/utils/format";

interface PlatformData {
  metrics: {
    totalOrganizations: number;
    activeOrganizations: number;
    totalUsers: number;
    totalLeads: number;
    totalCustomers: number;
    platformWonRevenue: number;
  };
  organizations: {
    id: string;
    name: string;
    slug: string;
    plan: "STARTER" | "PRO" | "ENTERPRISE";
    status: "ACTIVE" | "TRIAL" | "SUSPENDED";
    maxUsers: number;
    createdAt: string;
    _count: { members: number; leads: number; customers: number; deals: number };
  }[];
  users: {
    id: string;
    name: string;
    email: string;
    platformRole: string;
    isActive: boolean;
    createdAt: string;
    _count: { memberships: number };
  }[];
}

export function PlatformAdminClient({
  initialData,
}: {
  initialData: PlatformData;
}) {
  const [data, setData] = React.useState<PlatformData>(initialData);

  async function refresh() {
    const res = await fetch("/api/platform", { cache: "no-store" });
    const json = await res.json();
    if (json.success) setData(json.data);
  }

  async function updateOrg(
    organizationId: string,
    payload: {
      status?: "ACTIVE" | "TRIAL" | "SUSPENDED";
      plan?: "STARTER" | "PRO" | "ENTERPRISE";
    }
  ) {
    const res = await fetch("/api/platform", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId, payload }),
    });
    const json = await res.json();
    if (!json.success) {
      toast.error(json.error?.message || "Platform update failed");
      return;
    }
    toast.success("Tenant organization updated");
    void refresh();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Super Admin"
        description="Cross-tenant SaaS monitoring, subscription plans, and workspace status controls."
        actions={
          <Button variant="outline" asChild>
            <Link href="/admin">
              <ArrowLeft className="w-4 h-4" />
              Back to Org Admin
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="clay-card p-5 kpi-tint-purple">
          <Building2 className="w-5 h-5 text-primary mb-2" />
          <p className="text-2xl font-extrabold text-foreground">
            {data.metrics.totalOrganizations}
          </p>
          <p className="text-xs text-muted">
            Tenant Organizations ({data.metrics.activeOrganizations} active)
          </p>
        </div>
        <div className="clay-card p-5 kpi-tint-blue">
          <Users className="w-5 h-5 text-secondary mb-2" />
          <p className="text-2xl font-extrabold text-foreground">
            {data.metrics.totalUsers}
          </p>
          <p className="text-xs text-muted">Registered Platform Users</p>
        </div>
        <div className="clay-card p-5 kpi-tint-green">
          <DollarSign className="w-5 h-5 text-success mb-2" />
          <p className="text-2xl font-extrabold text-foreground">
            {formatCompactCurrency(data.metrics.platformWonRevenue)}
          </p>
          <p className="text-xs text-muted">Platform-Wide Won Revenue</p>
        </div>
        <div className="clay-card p-5 kpi-tint-orange">
          <Shield className="w-5 h-5 text-warning mb-2" />
          <p className="text-2xl font-extrabold text-foreground">
            {data.metrics.totalLeads} / {data.metrics.totalCustomers}
          </p>
          <p className="text-xs text-muted">Total Leads / Customers</p>
        </div>
      </div>

      <div className="clay-card p-5 space-y-4">
        <h3 className="text-base font-extrabold text-foreground">
          Tenant Organizations
        </h3>
        <div className="space-y-3">
          {data.organizations.map((org) => (
            <div
              key={org.id}
              className="clay-inset rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-sm font-extrabold text-foreground">
                    {org.name}
                  </span>
                  <StatusBadge status={org.status} />
                  <span className="text-[11px] font-bold text-primary">
                    {org.plan}
                  </span>
                </div>
                <p className="text-xs text-muted mt-1">
                  /{org.slug} · {org._count.members} members · {org._count.leads}{" "}
                  leads · {org._count.customers} customers · {org._count.deals}{" "}
                  deals · Created {formatDate(org.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Select
                  value={org.plan}
                  onValueChange={(v) =>
                    void updateOrg(org.id, {
                      plan: v as "STARTER" | "PRO" | "ENTERPRISE",
                    })
                  }
                >
                  <SelectTrigger className="w-36 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="STARTER">STARTER</SelectItem>
                    <SelectItem value="PRO">PRO</SelectItem>
                    <SelectItem value="ENTERPRISE">ENTERPRISE</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={org.status}
                  onValueChange={(v) =>
                    void updateOrg(org.id, {
                      status: v as "ACTIVE" | "TRIAL" | "SUSPENDED",
                    })
                  }
                >
                  <SelectTrigger className="w-36 h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                    <SelectItem value="TRIAL">TRIAL</SelectItem>
                    <SelectItem value="SUSPENDED">SUSPENDED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="clay-card p-5 space-y-4">
        <h3 className="text-base font-extrabold text-foreground">
          Platform Users ({data.users.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.users.map((u) => (
            <div
              key={u.id}
              className="clay-inset rounded-xl p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">
                  {u.name}
                </p>
                <p className="text-[11px] text-muted truncate">{u.email}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] font-bold text-primary block">
                  {u.platformRole}
                </span>
                <span className="text-[10px] text-muted">
                  {u._count.memberships} orgs
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
