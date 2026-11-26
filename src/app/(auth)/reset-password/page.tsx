"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { authClient } from "@/lib/auth/auth-client";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ResetValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [loading, setLoading] = React.useState(false);

  const form = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, newPassword: "" },
  });

  async function onSubmit(values: ResetValues) {
    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        token: values.token,
        newPassword: values.newPassword,
      });
      if (res.error) {
        toast.error(res.error.message || "Invalid or expired reset token");
        return;
      }
      toast.success("Password updated! Please sign in.");
      router.push("/login");
    } catch {
      toast.error("Failed to reset password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="clay-card p-7 space-y-6">
      <div className="space-y-1.5 text-center">
        <div className="mx-auto w-12 h-12 rounded-2xl clay-icon-purple text-white flex items-center justify-center mb-2">
          <KeyRound className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-extrabold text-foreground">
          Choose New Password
        </h1>
        <p className="text-xs text-muted">
          Enter a strong password to secure your ClientFlow account
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="token">Reset Token</Label>
          <Input id="token" {...form.register("token")} placeholder="Paste reset token" />
          {form.formState.errors.token && (
            <p className="text-xs text-danger">
              {form.formState.errors.token.message}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New Password</Label>
          <Input
            id="newPassword"
            type="password"
            placeholder="Min 8 chars, 1 uppercase, 1 number"
            {...form.register("newPassword")}
          />
          {form.formState.errors.newPassword && (
            <p className="text-xs text-danger">
              {form.formState.errors.newPassword.message}
            </p>
          )}
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading ? "Updating..." : "Update Password"}
        </Button>
      </form>

      <p className="text-center text-xs text-muted">
        <Link href="/login" className="font-bold text-primary hover:underline">
          Back to Sign In
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="clay-card p-7 text-center text-sm text-muted">
          Loading reset screen...
        </div>
      }
    >
      <ResetPasswordForm />
    </React.Suspense>
  );
}
