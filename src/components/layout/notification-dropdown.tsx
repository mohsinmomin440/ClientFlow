"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRelativeTime } from "@/lib/utils/format";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationDropdown({
  initialUnreadCount = 0,
}: {
  initialUnreadCount?: number;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);

  const loadNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setItems(json.data.items.slice(0, 6));
        setUnreadCount(json.data.unreadCount);
      }
    } catch {
      // Ignore transient network errors during background polling
    }
  }, []);

  React.useEffect(() => {
    void loadNotifications();
    // Periodic polling every 30 seconds for updated database notifications
    const interval = setInterval(() => {
      void loadNotifications();
    }, 30_000);
    return () => clearInterval(interval);
  }, [loadNotifications]);

  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    setUnreadCount(0);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  async function openNotification(n: NotificationItem) {
    if (!n.isRead) {
      await fetch(`/api/notifications/${n.id}`, { method: "PATCH" });
      setUnreadCount((c) => Math.max(0, c - 1));
      setItems((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      );
    }
    if (n.link) router.push(n.link);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open notifications"
          className="relative h-9 w-9 rounded-full clay-card-sm flex items-center justify-center text-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-[10px] font-bold text-white flex items-center justify-center shadow">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-2">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-xs font-bold text-foreground">
            Notifications ({unreadCount} unread)
          </span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read
            </button>
          )}
        </div>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted">
            You&apos;re all caught up!
          </div>
        ) : (
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => void openNotification(n)}
                className={`w-full text-left rounded-xl px-2.5 py-2 transition-colors cursor-pointer ${
                  n.isRead
                    ? "hover:bg-surface-soft/70 opacity-75"
                    : "bg-primary/8 hover:bg-primary/14"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {n.title}
                  </span>
                  <span className="text-[10px] text-muted shrink-0">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
                <p className="text-[11px] text-muted line-clamp-2 mt-0.5">
                  {n.message}
                </p>
              </button>
            ))}
          </div>
        )}
        <DropdownMenuSeparator />
        <Link
          href="/notifications"
          className="block text-center py-1.5 text-xs font-semibold text-primary hover:underline"
        >
          View All Notifications
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
