"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { signIn } from "@/lib/auth/auth-client";
import { loginSchema } from "@/lib/validations/auth";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setSubmitting(true);
    try {
      const result = await signIn.email({
        email: values.email,
        password: values.password,
      });

      if (result.error) {
        toast.error(result.error.message || "Invalid email or password");
        return;
      }

      toast.success("Welcome back to ClientFlow!");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAccount(email: string, password: string) {
    form.setValue("email", email, { shouldValidate: true });
    form.setValue("password", password, { shouldValidate: true });
  }

  return (
    <div className="clay-card p-7 space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          Welcome Back
        </h1>
        <p className="text-xs text-muted">
          Sign in to access your multi-tenant CRM workspace
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Work Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p className="text-xs text-danger">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...form.register("password")}
          />
          {form.formState.errors.password && (
            <p className="text-xs text-danger">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={submitting}>
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogIn className="w-4 h-4" />
          )}
          {submitting ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="clay-inset rounded-2xl p-3.5 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted text-center">
          Quick Demo Credentials (Seeded)
        </p>
        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              fillDemoAccount("admin@clientflow.demo", "ClientFlow@2026")
            }
          >
            Admin
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              fillDemoAccount("aarav.manager@clientflow.demo", "ClientFlow@2026")
            }
          >
            Manager
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              fillDemoAccount("rohan.sales@clientflow.demo", "ClientFlow@2026")
            }
          >
            Employee
          </Button>
        </div>
      </div>

      <p className="text-center text-xs text-muted">
        Don&apos;t have a workspace yet?{" "}
        <Link href="/register" className="font-bold text-primary hover:underline">
          Create Workspace
        </Link>
      </p>
    </div>
  );
}
