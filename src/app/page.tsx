import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Kanban,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getOptionalSessionContext } from "@/lib/auth/context";
import { ClientFlowLogo } from "@/components/layout/clientflow-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const session = await getOptionalSessionContext().catch(() => null);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="max-w-7xl w-full mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <ClientFlowLogo tagline="Manage Leads. Build Relationships. Close Deals." />
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {session ? (
            <Button asChild>
              <Link href="/dashboard">
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
              <Button asChild>
                <Link href="/register">
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-20 flex flex-col gap-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full clay-card-sm px-4 py-1.5 text-xs font-bold text-primary">
              <ShieldCheck className="w-4 h-4" />
              Multi-Tenant SaaS CRM · PostgreSQL &amp; RBAC
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-[1.12]">
              Manage Leads.{" "}
              <span className="text-primary">Build Relationships.</span> Close
              Deals.
            </h1>
            <p className="text-base text-muted max-w-2xl leading-relaxed">
              ClientFlow unifies lead capture, customer profiles, Kanban deal
              pipelines, team follow-ups, and real-time PostgreSQL revenue
              analytics inside isolated company workspaces.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button size="lg" asChild>
                <Link href={session ? "/dashboard" : "/register"}>
                  {session ? "Go to Workspace" : "Launch Your Workspace"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
              {!session && (
                <Button size="lg" variant="outline" asChild>
                  <Link href="/login">Sign In to Demo</Link>
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
              {[
                "Strict Tenant Isolation",
                "Role-Based Permissions",
                "Interactive Deal Kanban",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 text-xs font-semibold text-foreground"
                >
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="clay-card p-5 kpi-tint-blue space-y-3">
              <div className="w-11 h-11 rounded-2xl clay-icon-blue text-white flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                Lead &amp; Customer Hub
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Capture leads, log notes, convert into customers atomically, and
                manage primary company contacts.
              </p>
            </div>
            <div className="clay-card p-5 kpi-tint-purple space-y-3">
              <div className="w-11 h-11 rounded-2xl clay-icon-purple text-white flex items-center justify-center">
                <Kanban className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                Kanban Pipeline
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Drag deals across 7 sales stages with weighted forecasting and
                instant PostgreSQL persistence.
              </p>
            </div>
            <div className="clay-card p-5 kpi-tint-green space-y-3 sm:col-span-2">
              <div className="w-11 h-11 rounded-2xl clay-icon-green text-white flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-foreground">
                Live Revenue Analytics &amp; Team Accountability
              </h3>
              <p className="text-xs text-muted leading-relaxed">
                Monitor conversion funnels, overdue follow-ups, team quotas, and
                export filtered CSV reports in seconds.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
