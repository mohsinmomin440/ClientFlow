"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Mail } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { authClient } from "@/lib/auth/auth-client";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ForgotValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotValues) {
    setLoading(true);
    try {
      const res = await authClient.requestPasswordReset({
        email: values.email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (res.error) {
        toast.error(res.error.message || "Could not request password reset");
        return;
      }
      setSent(true);
      toast.success("If an account exists, a reset link has been generated.");
    } catch {
      toast.error("Request failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="clay-card p-7 space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-extrabold text-foreground">
          Reset Password
        </h1>
        <p className="text-xs text-muted">
          Enter your work email to receive a password reset link
        </p>
      </div>

      {sent ? (
        <div className="clay-inset rounded-2xl p-4 text-center space-y-3">
          <Mail className="w-8 h-8 text-primary mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            Check your inbox
          </p>
          <p className="text-xs text-muted">
            If an account is registered for that email, a password reset link
            has been dispatched (or logged in the server console if Resend is not
            configured locally).
          </p>
        </div>
      ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              placeholder="name@company.com"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-xs text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {loading ? "Sending..." : "Send Reset Link"}
          </Button>
        </form>
      )}

      <div className="text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
