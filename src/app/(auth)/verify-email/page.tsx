"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck, XCircle } from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = React.useState<"idle" | "verifying" | "success" | "error">(
    token ? "verifying" : "idle"
  );
  const [message, setMessage] = React.useState("");

  React.useEffect(() => {
    if (!token) return;
    let active = true;
    authClient
      .verifyEmail({ query: { token } })
      .then((res) => {
        if (!active) return;
        if (res.error) {
          setStatus("error");
          setMessage(res.error.message || "Verification token is invalid or expired.");
        } else {
          setStatus("success");
        }
      })
      .catch(() => {
        if (active) {
          setStatus("error");
          setMessage("Could not verify email.");
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="clay-card p-7 text-center space-y-4">
      <div className="mx-auto w-12 h-12 rounded-2xl clay-icon-green text-white flex items-center justify-center">
        {status === "error" ? (
          <XCircle className="w-6 h-6" />
        ) : status === "success" ? (
          <CheckCircle2 className="w-6 h-6" />
        ) : (
          <MailCheck className="w-6 h-6" />
        )}
      </div>

      <h1 className="text-xl font-extrabold text-foreground">
        {status === "verifying"
          ? "Verifying your email..."
          : status === "success"
            ? "Email Verified!"
            : status === "error"
              ? "Verification Failed"
              : "Email Verification"}
      </h1>
      <p className="text-xs text-muted">
        {status === "error"
          ? message
          : status === "success"
            ? "Your email address has been verified."
            : "Open the verification link from your email inbox to verify your address."}
      </p>

      <Button asChild className="w-full">
        <Link href="/dashboard">Continue to ClientFlow</Link>
      </Button>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="clay-card p-7 text-center text-sm text-muted">
          Checking verification...
        </div>
      }
    >
      <VerifyEmailInner />
    </React.Suspense>
  );
}
