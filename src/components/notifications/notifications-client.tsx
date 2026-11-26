"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { formatRelativeTime } from "@/lib/utils/format";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsClient({
  initialItems,
}: {
  initialItems: NotificationRow[];
}) {
  const [items, setItems] = React.useState<NotificationRow[]>(initialItems);
  const [filter, setFilter] = React.useState<"ALL" | "UNREAD">("ALL");

  const refresh = React.useCallback(async () => {
    const res = await fetch(
      `/api/notifications${filter === "UNREAD" ? "?unread=true" : ""}`,
      { cache: "no-store" }
    );
    const json = await res.json();
    if (json.success) setItems(json.data.items);
  }, [filter]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  async function markRead(id: string) {
    const res = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    }
  }

  async function markAllRead() {
    const res = await fetch("/api/notifications", { method: "PATCH" });
    if (res.ok) {
      toast.success("All notifications marked as read");
      void refresh();
    }
  }

  async function removeNotification(id: string) {
    const res = await fetch(`/api/notifications/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Notification deleted");
      setItems((prev) => prev.filter((n) => n.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Stay informed on assigned leads, pipeline moves, tasks, and follow-up reminders."
        actions={
          <Button variant="outline" onClick={() => void markAllRead()}>
            <CheckCheck className="w-4 h-4" />
            Mark All as Read
          </Button>
        }
      />

      <div className="inline-flex items-center gap-1 clay-inset rounded-xl p-1">
        {(["ALL", "UNREAD"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              filter === tab
                ? "clay-nav-active text-white"
                : "text-muted hover:text-foreground"
            }`}
          >
            {tab === "ALL" ? "All Notifications" : "Unread Only"}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="No notifications"
          description="You are completely caught up."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`clay-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.isRead ? "opacity-80" : "ring-2 ring-primary/20"
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                  <h3 className="text-sm font-bold text-foreground truncate">
                    {n.title}
                  </h3>
                  <span className="text-[11px] text-muted">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-muted">{n.message}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {n.link && (
                  <Button size="sm" variant="outline" asChild>
                    <Link href={n.link}>Open</Link>
                  </Button>
                )}
                {!n.isRead && (
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Mark read"
                    onClick={() => void markRead(n.id)}
                  >
                    <Check className="w-4 h-4 text-success" />
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-danger hover:text-danger"
                  onClick={() => void removeNotification(n.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
