"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === "dark" : false;

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "relative inline-flex h-9 w-[70px] items-center justify-between rounded-full clay-card-sm px-2 transition-all cursor-pointer",
        className
      )}
    >
      <Sun
        className={cn(
          "h-4 w-4 z-10 transition-colors",
          !isDark ? "text-amber-500" : "text-muted"
        )}
      />
      <Moon
        className={cn(
          "h-4 w-4 z-10 transition-colors",
          isDark ? "text-white" : "text-muted"
        )}
      />
      <span
        className={cn(
          "absolute top-1 h-7 w-7 rounded-full transition-transform duration-200 clay-nav-active",
          isDark ? "translate-x-[31px]" : "translate-x-[-1px] opacity-25"
        )}
      />
    </button>
  );
}
