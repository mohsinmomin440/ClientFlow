"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { signUp } from "@/lib/auth/auth-client";
import { registerSchema } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type RegisterValues = z.infer<typeof registerSchema>;

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invitationId = searchParams.get("invitationId");
  const invitedEmail = searchParams.get("email") || "";
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: invitedEmail,
      password: "",
      organizationName: invitationId ? "Invited Workspace" : "",
    },
  });

  async function onSubmit(values: RegisterValues) {
    setSubmitting(true);
    try {
      const signUpResult = await signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
      });

      if (signUpResult.error) {
        toast.error(signUpResult.error.message || "Registration failed");
        return;
      }

      if (invitationId) {
        const inviteRes = await fetch("/api/invitations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "accept", invitationId }),
        });
        const inviteJson = await inviteRes.json();
        if (!inviteJson.success) {
          toast.error(inviteJson.error?.message || "Failed to accept invitation");
          return;
        }
        toast.success("Account created and invitation accepted!");
      } else {
        const orgRes = await fetch("/api/organizations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: values.organizationName }),
        });
        const orgJson = await orgRes.json();
        if (!orgJson.success) {
          toast.error(
            orgJson.error?.message || "Account created, but workspace setup failed"
          );
          return;
        }
        toast.success("Workspace created! Welcome to ClientFlow.");
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="clay-card p-7 space-y-6">
      <div className="space-y-1.5 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          {invitationId ? "Accept Team Invitation" : "Create Your Workspace"}
        </h1>
        <p className="text-xs text-muted">
          {invitationId
            ? "Complete your profile to join your organization"
            : "Set up an isolated multi-tenant CRM for your company"}
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {!invitationId && (
          <div className="space-y-1.5">
            <Label htmlFor="organizationName">Company / Workspace Name</Label>
            <Input
              id="organizationName"
              placeholder="Acme Dynamics Inc."
              {...form.register("organizationName")}
            />
            {form.formState.errors.organizationName && (
              <p className="text-xs text-danger">
                {form.formState.errors.organizationName.message}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="name">Full Name</Label>
          <Input
            id="name"
            placeholder="Alex Morgan"
            {...form.register("name")}
          />
          {form.formState.errors.name && (
            <p className="text-xs text-danger">
              {form.formState.errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Work Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="alex@company.com"
            readOnly={Boolean(invitedEmail)}
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p className="text-xs text-danger">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            placeholder="Min 8 chars, 1 uppercase, 1 number"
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
            <UserPlus className="w-4 h-4" />
          )}
          {submitting
            ? "Setting up workspace..."
            : invitationId
              ? "Join Workspace"
              : "Create Workspace"}
        </Button>
      </form>

      <p className="text-center text-xs text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-primary hover:underline">
          Sign In
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense
      fallback={
        <div className="clay-card p-7 text-center text-sm text-muted">
          Loading registration form...
        </div>
      }
    >
      <RegisterFormContent />
    </React.Suspense>
  );
}
