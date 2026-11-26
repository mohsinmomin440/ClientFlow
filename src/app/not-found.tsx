import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="clay-card max-w-md w-full p-8 text-center space-y-5">
        <div className="mx-auto w-16 h-16 rounded-2xl clay-icon-purple text-white flex items-center justify-center">
          <Compass className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            404 — Page Not Found
          </p>
          <h1 className="text-2xl font-bold text-foreground">
            Lost in the pipeline?
          </h1>
          <p className="text-sm text-muted">
            The page you are looking for does not exist or has been moved.
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link href="/dashboard">
            <ArrowLeft className="w-4 h-4" />
            Return to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
