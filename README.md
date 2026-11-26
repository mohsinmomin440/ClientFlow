# ClientFlow — Multi-Tenant CRM Management SaaS

**Tagline:** *Manage Leads. Build Relationships. Close Deals.*  
**Live Deployment:** https://clientflow-crm-pi.vercel.app

ClientFlow is a production-ready, full-stack multi-tenant CRM Management System built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **PostgreSQL**, **Better Auth**, **Recharts**, and **TanStack Table**, styled with a Soft 3D / Claymorphism-inspired Neumorphic UI across Light and Dark themes.

---

## 1. Project Overview

ClientFlow enables independent companies (tenants) to manage their entire revenue lifecycle inside isolated workspaces:

- **Multi-Tenant Isolation:** Each organization owns isolated leads, customers, contacts, pipelines, deals, tasks, follow-ups, employees, teams, notifications, and activity logs.
- **Role-Based Access Control (RBAC):** Platform-level `SUPER_ADMIN` governance plus organization-level `ADMIN`, `MANAGER`, and `EMPLOYEE` roles backed by a 26-permission PostgreSQL matrix.
- **Soft 3D Claymorphic UI:** Dual Light (soft lavender-white) and Dark (deep navy-violet) themes, collapsible navigation, global `Ctrl + K` search, interactive drag-and-drop Kanban pipeline, and responsive design.

---

## 2. UI Design Showcase (Light & Dark Themes)

ClientFlow's visual design system, Soft 3D claymorphic surfaces, typography, and dashboard hierarchy are built around the following Light and Dark theme UI reference designs:

### Light Theme — Soft Lavender Claymorphism
![ClientFlow Light Theme Dashboard UI](./a_polished_modern_saas_crm_dashboard_ui_mockup_in.png)

### Wide Soft 3D Neumorphic Layout
![ClientFlow Wide Soft 3D Neumorphism UI](./wide_modern_3d_soft_neumorphism_saas_crm_dashboar.png)

### Dark Theme — Deep Navy & Violet Elevation
![ClientFlow Dark Theme Dashboard UI](./a_polished_modern_dark_themed_ui_dashboard_screens.png)

---

## 3. Core Features

- **Authentication & Workspaces (Better Auth):** Email/password registration with workspace creation, login, logout, password reset, email verification flow, invitation acceptance, profile & password management, and verified multi-workspace switching.
- **Dashboard & Date Filtering:** Real PostgreSQL KPIs (Total Leads, Customers, Total Revenue, Closed Deals, Conversion Rate, Pending Follow-ups), period comparison percentages, sparklines, Sales Overview chart, Sales Pipeline funnel, Upcoming Follow-ups, Recent Activities, Team Performance, Recent Leads/Deals, and Pending Tasks.
- **Lead Management:** Full CRUD, search, multi-filter, sorting, pagination, bulk status & owner assignment, lead notes, activity timeline, CSV export, and transactional Lead-to-Customer (+ optional Deal) conversion.
- **Customer & Contact Management:** Full account CRUD, customer profiles, multiple linked contacts per account with primary designation, notes, and CSV export.
- **Sales Pipeline & Deals:** 7-stage interactive Kanban board (`@dnd-kit`) with optimistic drag-and-drop updates + automatic rollback on error, weighted pipeline analytics, stage progression stepper, Won/Lost closure, and activity tracking.
- **Tasks & Follow-Up Reminders:** Linked tasks with overdue indicators, priority & personal/team filtering, follow-up scheduling (`Phone Call`, `Email`, `Meeting`, `WhatsApp`, `Demo`, `Other`) across Upcoming / Due / Overdue / Completed categories, plus cron-ready scheduled reminder processing (`scripts/run-reminders.ts` and `/api/webhooks/reminders`).
- **Employees & Teams:** Employee directory, hierarchy, role assignment, deactivation, team creation with manager assignment, team revenue, and task completion tracking.
- **Analytics & Reporting:** Interactive Recharts visualizations (Area, Line, Bar, Donut/Pie charts) with Date Range, Employee, Team, Lead Source, Deal Stage, and Customer Segment filters, CSV export, and print-ready views.
- **Notifications & Audit Logs:** Persistent in-app notifications (30-second periodic polling dropdown + dedicated `/notifications` page) and sanitized organization `ActivityLog`.
- **Admin & Super Admin Panels:** Organization settings, member management, invitations, interactive RBAC permission matrix (`/admin`), and Super Admin platform governance (`/admin/platform`).

---

## 4. Technology Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide React, Recharts, React Hook Form, Zod, TanStack Table, `@dnd-kit`, Sonner, `next-themes`
- **Backend:** Next.js Route Handlers, Server Components, Shared Service Layer (`src/server/services/*`), Zod Validation, Centralized Error Normalization, In-Memory Rate Limiter
- **Database:** PostgreSQL + Prisma ORM v6
- **Authentication:** Better Auth + Organization Plugin + Argon2/Scrypt Password Hashing (`better-auth/crypto`)
- **Email:** Resend SDK (transparently skips/reports when `RESEND_API_KEY` is unconfigured)
- **Testing:** Vitest, React Testing Library, Playwright

---

## 5. Architecture & Folder Structure

```text
ClientFlow/
├── prisma/
│   ├── schema.prisma          # Normalized PostgreSQL multi-tenant schema
│   ├── seed.ts                # Idempotent multi-org demo seed
│   └── migrations/            # Applied Prisma SQL migrations
├── scripts/
│   ├── local-postgres.ts      # Optional local PostgreSQL 17 runner (dev/test)
│   └── run-reminders.ts       # Scheduled follow-up & task deadline processor
├── src/
│   ├── app/
│   │   ├── (auth)/            # Login, register, forgot/reset password, verify email
│   │   ├── (dashboard)/       # Protected CRM routes (dashboard, leads, pipeline, etc.)
│   │   ├── api/               # REST Route Handlers + Better Auth catch-all
│   │   ├── globals.css        # Light & Dark Soft 3D Claymorphic design tokens
│   │   └── layout.tsx         # Root layout, ThemeProvider, Toaster
│   ├── components/            # Reusable UI primitives, layout shell, feature views
│   ├── lib/                   # Auth config, tenant context, Prisma client, RBAC, Zod
│   ├── server/                # Shared business services & reminder job processor
│   └── middleware.ts          # Cookie-based route gatekeeper
└── tests/
    ├── unit/                  # Zod, RBAC, rate limiter, and component tests
    ├── integration/           # Real PostgreSQL CRUD, analytics & multi-tenant tests
    └── e2e/                   # Playwright browser tests
```

---

## 6. Prerequisites (Windows 10/11)

- **Node.js** `>= 20` (tested on Node `v24.22.0`)
- **npm** `>= 10`
- **PostgreSQL** `15+` (either an existing local/cloud PostgreSQL URL, or run the included local PostgreSQL 17 runner via `npm run db:local`)

---

## 7. Installation & Setup (Windows PowerShell)

```powershell
cd "D:\BCA\SEM-6\ClientFlow"
npm install
```

Create `.env` from `.env.example`:

```powershell
Copy-Item .env.example .env
```

---

## 8. Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string for the application database |
| `TEST_DATABASE_URL` | For tests | Isolated PostgreSQL connection string for integration tests |
| `BETTER_AUTH_SECRET` | Yes | Cryptographic secret (`32+` bytes) used by Better Auth sessions |
| `BETTER_AUTH_URL` | Yes | Base URL for Better Auth (e.g., `http://localhost:3000`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public application URL used by client auth & invitation links |
| `RESEND_API_KEY` | Optional | Resend API key for transactional email verification, resets, invites, and reminders |
| `EMAIL_FROM` | Optional | Verified sender address when `RESEND_API_KEY` is configured |
| `CRON_SECRET` | Optional | Bearer secret required by `POST /api/webhooks/reminders` |

---

## 9. Database Setup, Migrations & Seeding (PowerShell)

If you do not have system PostgreSQL installed locally, start the bundled local PostgreSQL 17 server in a dedicated terminal window:

```powershell
npm run db:local
```

Generate Prisma Client, apply migrations, and seed demo data:

```powershell
npx prisma generate
npx prisma migrate dev
npm run db:seed
```

---

## 10. Demo Login Credentials (Local Development Only)

Seeded under primary workspace **ClientFlow Enterprise**:

| Role | Email | Password |
| --- | --- | --- |
| **Super Admin / Org Admin** | `admin@clientflow.demo` | `ClientFlow@2026` |
| **Sales Manager** | `aarav.manager@clientflow.demo` | `ClientFlow@2026` |
| **Marketing Manager** | `neha.manager@clientflow.demo` | `ClientFlow@2026` |
| **Employee (Sales Rep)** | `rohan.sales@clientflow.demo` | `ClientFlow@2026` |
| **Employee (Support)** | `diya.support@clientflow.demo` | `ClientFlow@2026` |

Seeded isolated secondary tenant **NovaPulse Dynamics**:

| Role | Email | Password |
| --- | --- | --- |
| **Org 2 Admin** | `admin@novapulse.demo` | `NovaPulse@2026` |

---

## 11. Development, Testing & Production Commands (PowerShell)

```powershell
# Start development server
npm run dev

# Type checking & Linting
npm run typecheck
npm run lint

# Run unit & PostgreSQL integration tests
npm run test

# Run Playwright E2E tests
npm run test:e2e

# Trigger due follow-up & task deadline reminders manually
npm run jobs:reminders

# Production build & start
npm run build
npm run start
```

---

## 12. Deployment (Vercel + Managed PostgreSQL)

1. Provision a managed PostgreSQL database (Neon, Supabase, RDS, or Vercel Postgres).
2. Configure all environment variables from `.env.example` in your hosting provider (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `DATABASE_URL`, `RESEND_API_KEY`, `CRON_SECRET`).
3. Run database migrations during release: `npx prisma migrate deploy`.
4. Configure a Vercel Cron Job (or external scheduler) to send `POST /api/webhooks/reminders` with `Authorization: Bearer <CRON_SECRET>`.

---

## 13. Security Notes

- Organization isolation is enforced on the server in every service function via `requireAuthContext()`; client-supplied organization IDs are ignored unless verified in `OrganizationMember`.
- Cross-tenant foreign keys (`assignedToId`, `customerId`, `leadId`, `stageId`, `teamId`) are validated against `ctx.organizationId`.
- Platform administration (`/admin/platform`, `/api/platform`) strictly requires `platformRole === "SUPER_ADMIN"`.
- Sensitive credentials, tokens, and secrets are never persisted to `ActivityLog` or exposed in API error payloads.
- Authentication POST endpoints (`/sign-in/email`, `/sign-up/email`, `/request-password-reset`, `/reset-password`) are protected by rate limiting.
