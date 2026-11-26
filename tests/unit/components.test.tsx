import * as React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Users } from "lucide-react";
import { StatCard } from "@/components/shared/dashboard-card";
import { PriorityBadge, StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

describe("Reusable UI Components", () => {
  it("renders StatCard with KPI value, title, and trend indicator", () => {
    render(
      <StatCard
        title="Total Leads"
        value="2,580"
        change={12.5}
        periodLabel="vs last 30d"
        icon={<Users className="w-5 h-5" />}
        tone="blue"
      />
    );

    expect(screen.getByText("2,580")).toBeInTheDocument();
    expect(screen.getByText("Total Leads")).toBeInTheDocument();
    expect(screen.getByText("+12.5%")).toBeInTheDocument();
  });

  it("renders StatusBadge and PriorityBadge labels cleanly", () => {
    render(
      <div>
        <StatusBadge status="QUALIFIED" />
        <PriorityBadge priority="URGENT" />
      </div>
    );

    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getByText("Urgent")).toBeInTheDocument();
  });

  it("renders EmptyState with title and description", () => {
    render(
      <EmptyState
        title="No records found"
        description="Try adjusting your filters."
      />
    );
    expect(screen.getByText("No records found")).toBeInTheDocument();
    expect(screen.getByText("Try adjusting your filters.")).toBeInTheDocument();
  });
});
