# CLAUDE.md — ClientFlow Engineering Rules & Architecture

## Overview

**ClientFlow** is a multi-tenant SaaS CRM platform built with Next.js App Router, TypeScript, Tailwind CSS, Prisma ORM, PostgreSQL, and Better Auth.

## Architectural Principles

1. **Tenant Isolation First**:
   - Every organization-owned record carries `organizationId` and is indexed by it.
   - Never trust `organizationId` passed in request query params, body, or headers without validating active `OrganizationMember` status in PostgreSQL via `requireAuthContext()` (`src/lib/auth/context.ts`).
   - Always validate foreign keys (`assignedToId`, `customerId`, `leadId`, `stageId`, `teamId`) belong to `ctx.organizationId`.

2. **Server-Side RBAC & Scoping**:
   - Use `requirePermission(ctx, permissionKey)` in every protected service function and API handler.
   - Hiding buttons in client components is UX only, never authorization.
   - `SUPER_ADMIN` platform routes (`/api/platform`, `/admin/platform`) require `requireSuperAdmin(ctx)` and must reject organization `ADMIN` users.
   - Record visibility scales by role (`ADMIN`: full org, `MANAGER`: self + managed teams/reports, `EMPLOYEE`: assigned or created records).

3. **Shared Service Layer**:
   - API Route Handlers (`src/app/api/*`) and Server Components must delegate business logic, transactions, activity logging, and notification dispatch to `src/server/services/*` instead of duplicating Prisma queries.
   - Wrap multi-step state transitions (lead conversion, pipeline moves, role updates) in `prisma.$transaction`.

4. **Validation & Safe Errors**:
   - Validate all external payloads with Zod schemas in `src/lib/validations/*`.
   - Normalize exceptions through `normalizeError` / `errorResponse` (`src/lib/utils/errors.ts`, `src/lib/utils/api-response.ts`) so internal Prisma errors or stack traces are never exposed to clients.
   - Never log credentials, tokens, or secrets into `ActivityLog`.

5. **UI/UX Design System**:
   - Follow the Soft 3D / Claymorphism-inspired Neumorphic theme tokens in `src/app/globals.css`.
   - Ensure full Light and Dark theme parity across every component.
   - Keep `Server Components` as defaults; mark interactive views with `"use client"`.

6. **Windows PowerShell Compatibility**:
   - Keep all npm scripts, Prisma commands, and documentation compatible with Windows PowerShell (`cd "D:\BCA\SEM-6\ClientFlow"`).
