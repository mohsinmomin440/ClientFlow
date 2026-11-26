import Link from "next/link";
import { ClientFlowLogo } from "@/components/layout/clientflow-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col p-6">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Link href="/">
          <ClientFlowLogo tagline="Manage Leads. Build Relationships. Close Deals." />
        </Link>
        <ThemeToggle />
      </div>
      <div className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
