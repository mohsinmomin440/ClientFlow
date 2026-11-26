import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary/15 text-primary dark:bg-primary/20",
        secondary: "bg-secondary/15 text-secondary dark:bg-secondary/20",
        success: "bg-success/15 text-success dark:bg-success/20",
        warning: "bg-warning/20 text-amber-700 dark:text-warning",
        danger: "bg-danger/15 text-danger dark:bg-danger/20",
        muted: "bg-surface-soft text-muted",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
