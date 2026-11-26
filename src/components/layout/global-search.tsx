"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  CheckSquare,
  Contact2,
  Loader2,
  Search,
  UserCheck,
  Users,
} from "lucide-react";

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

interface SearchResults {
  leads: SearchHit[];
  customers: SearchHit[];
  contacts: SearchHit[];
  deals: SearchHit[];
  employees: SearchHit[];
  tasks: SearchHit[];
}

const GROUPS: Array<{
  key: keyof SearchResults;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "leads", label: "Leads", icon: Users },
  { key: "customers", label: "Customers", icon: Building2 },
  { key: "contacts", label: "Contacts", icon: Contact2 },
  { key: "deals", label: "Deals", icon: Briefcase },
  { key: "employees", label: "Employees", icon: UserCheck },
  { key: "tasks", label: "Tasks", icon: CheckSquare },
];

export function GlobalSearch() {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [results, setResults] = React.useState<SearchResults | null>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        if (!cancelled && json.success) {
          setResults(json.data);
        }
      } catch {
        // Ignore abort/transient errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const totalHits = results
    ? GROUPS.reduce((sum, g) => sum + (results[g.key]?.length ?? 0), 0)
    : 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-muted absolute left-4 pointer-events-none" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search customers, leads, or tasks... (Ctrl + K)"
          aria-label="Global CRM search"
          className="h-10 w-full rounded-full clay-card-sm pl-10 pr-4 text-sm text-foreground placeholder:text-muted/80 focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        {loading && (
          <Loader2 className="w-4 h-4 animate-spin text-primary absolute right-4" />
        )}
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 mt-2 z-50 clay-card p-3 max-h-[70vh] overflow-y-auto shadow-2xl">
          {loading && !results ? (
            <div className="py-6 text-center text-xs text-muted">
              Searching across your workspace...
            </div>
          ) : totalHits === 0 ? (
            <div className="py-6 text-center text-xs text-muted">
              No matching records found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <div className="space-y-3">
              {GROUPS.map((group) => {
                const items = results?.[group.key] ?? [];
                if (items.length === 0) return null;
                const Icon = group.icon;
                return (
                  <div key={group.key}>
                    <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                      <Icon className="w-3.5 h-3.5 text-primary" />
                      {group.label}
                    </div>
                    <div className="space-y-1">
                      {items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push(item.href);
                          }}
                          className="w-full text-left flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                          <span className="text-sm font-semibold text-foreground truncate">
                            {item.title}
                          </span>
                          <span className="text-xs text-muted shrink-0">
                            {item.subtitle}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
