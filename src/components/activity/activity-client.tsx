"use client";

import * as React from "react";
import { Activity } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { FilterDropdown } from "@/components/shared/filter-dropdown";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils/format";

interface ActivityRow {
  id: string;
  actorName: string | null;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export function ActivityClient({
  initialItems,
  initialTotal,
}: {
  initialItems: ActivityRow[];
  initialTotal: number;
}) {
  const [items, setItems] = React.useState<ActivityRow[]>(initialItems);
  const [total, setTotal] = React.useState(initialTotal);
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [entityType, setEntityType] = React.useState("");
  const pageSize = 20;

  React.useEffect(() => {
    const t = setTimeout(async () => {
      const p = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (search.trim()) p.set("search", search.trim());
      if (entityType) p.set("entityType", entityType);
      const res = await fetch(`/api/activity?${p.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        setItems(json.data);
        setTotal(json.meta.total);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [page, search, entityType]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity Audit Log"
        description="Immutable organization audit stream across leads, customers, deals, tasks, and configuration changes."
      />

      <div className="clay-card-sm p-3.5 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search actor, action, summary..."
          className="flex-1 min-w-[220px]"
        />
        <FilterDropdown
          value={entityType}
          onValueChange={(v) => {
            setEntityType(v);
            setPage(1);
          }}
          placeholder="Entity"
          allLabel="All Entities"
          options={[
            { label: "Lead", value: "Lead" },
            { label: "Customer", value: "Customer" },
            { label: "Contact", value: "Contact" },
            { label: "Deal", value: "Deal" },
            { label: "Task", value: "Task" },
            { label: "FollowUp", value: "FollowUp" },
            { label: "Employee", value: "Employee" },
            { label: "Organization", value: "Organization" },
          ]}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-6 h-6" />}
          title="No activity records match"
          description="Actions taken across the CRM are logged here automatically."
        />
      ) : (
        <div className="clay-card p-5 space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="clay-inset rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary">{item.entityType}</Badge>
                  <span className="text-xs font-bold text-foreground">
                    {item.summary}
                  </span>
                </div>
                <p className="text-[11px] text-muted">
                  Actor: {item.actorName || "System"} · Event: {item.action}
                </p>
              </div>
              <span className="text-xs text-muted shrink-0">
                {formatDateTime(item.createdAt)}
              </span>
            </div>
          ))}
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={Math.ceil(total / pageSize)}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
