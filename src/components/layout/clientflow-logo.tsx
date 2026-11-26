import { cn } from "@/lib/utils/cn";

export function ClientFlowLogo({
  collapsed = false,
  tagline = "CRM Management",
  className,
}: {
  collapsed?: boolean;
  tagline?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3 select-none", className)}>
      <div className="relative w-10 h-10 rounded-2xl clay-icon-purple flex items-center justify-center shrink-0">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M17.5 7.5A7 7 0 1 0 17.5 16.5"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M12 12H20M20 12L17 9M20 12L17 15"
            stroke="#93C5FD"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="text-lg font-extrabold tracking-tight text-foreground leading-none">
            Client<span className="text-primary">Flow</span>
          </div>
          <p className="text-[11px] font-medium text-muted mt-0.5 truncate">
            {tagline}
          </p>
        </div>
      )}
    </div>
  );
}
