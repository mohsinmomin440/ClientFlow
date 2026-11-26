# PROJECT_PLAN.md — ClientFlow Development Roadmap & Status

## 1. Development Phases

| Phase | Scope | Status |
| --- | --- | --- |
| Phase 0 | Repository inspection, PNG reference analysis, tooling check | Completed |
| Phase 1 | Next.js App Router, TypeScript, Tailwind CSS v4, Radix UI, ESLint | Completed |
| Phase 2 | PostgreSQL 17, Prisma ORM schema, initial migration, idempotent seed | Completed |
| Phase 3 | Better Auth authentication, multi-tenant context, RBAC & middleware | Completed |
| Phase 4 | Soft 3D Light/Dark design system, dashboard shell, KPI cards & charts | Completed |
| Phase 5 | Leads, Customers, Contacts, Sales Pipeline Kanban, Deals | Completed |
| Phase 6 | Tasks, Follow-ups & Reminders, Employees, Teams, Admin & Platform Admin | Completed |
| Phase 7 | Analytics & Reporting, Global Search (`Ctrl+K`), Notifications, Audit Log | Completed |
| Phase 8 | Security & tenant isolation audit, error normalization, rate limiting | Completed |
| Phase 9 | Unit tests, PostgreSQL integration tests, Playwright E2E tests | Completed |
| Phase 10 | Documentation (`README.md`, `PROJECT_PLAN.md`, `CLAUDE.md`) & final build | Completed |

---

## 2. Completed Features

- **Authentication & Multi-Tenancy:** Better Auth email/password registration, login, logout, password reset, email verification routes, workspace creation, invitation flow, and DB-verified organization switching.
- **Role-Based Access Control (RBAC):** `SUPER_ADMIN` platform role plus organization `ADMIN`, `MANAGER`, and `EMPLOYEE` roles backed by 26 granular permissions in PostgreSQL (`Permission`, `Role`, `RolePermission`) and record-level assignee/team scoping.
- **Core CRM Entities:** Full CRUD, filtering, sorting, pagination, bulk lead updates, transactional lead-to-customer (+ optional deal) conversion, customer contact linking with primary designation, and CSV exports.
- **Sales Pipeline & Deals:** 7-stage `@dnd-kit` drag-and-drop Kanban board with optimistic updates and rollback on error, deal detail stage progression, Won/Lost closure, and weighted pipeline analytics.
- **Productivity & Automation:** Task management with overdue detection, follow-up scheduler across `Upcoming`, `Due`, `Overdue`, and `Completed` queues, and automated reminder processing (`src/server/jobs/reminder-processor.ts`, `/api/webhooks/reminders`).
- **Analytics & Audit:** Real PostgreSQL dashboard KPIs with period comparison + Recharts analytics suite + CSV export + print views + sanitized `ActivityLog`.

---

## 3. Technical Decisions

1. **Unified Next.js Full-Stack Monolith:** All REST API handlers (`src/app/api/*`) and React Server Components call shared server-side services (`src/server/services/*`) to eliminate duplicated authorization or business logic.
2. **Prisma v6 + PostgreSQL:** Chosen for deterministic `schema.prisma` migrations, relational integrity (`onDelete: Cascade` / `SetNull` / `Restrict`), and clean Better Auth adapter integration.
3. **Local PostgreSQL Runner (`scripts/local-postgres.ts`):** Included via `embedded-postgres` (`devDependencies`) so developers on Windows without a global PostgreSQL installation can boot PostgreSQL 17 immediately with `npm run db:local`, while production deployments connect to any managed PostgreSQL via `DATABASE_URL`.
4. **Honest External Service Boundaries:** Resend email dispatch (`src/lib/email/resend.ts`) checks for `RESEND_API_KEY` and reports unconfigured status explicitly (returning direct invitation links in Admin UI and logging dev auth URLs to server console) rather than simulating fake email delivery.
5. **Periodic Polling for Notifications:** The header notification bell uses a 30-second periodic polling interval against `/api/notifications` rather than an external WebSocket server, keeping Vercel deployment compatible.

---

## 4. Pending / External Configuration Items

- **Email Delivery (`RESEND_API_KEY`):** Configure a valid Resend API key and verified `EMAIL_FROM` domain in `.env` to enable live outbound email delivery for invitations, verification, password resets, and follow-up reminders.
- **Scheduled Cron Trigger (`CRON_SECRET`):** Configure a production cron scheduler (e.g., Vercel Cron) to invoke `POST /api/webhooks/reminders` with `Authorization: Bearer <CRON_SECRET>`.

---

## 5. Testing & Verification Status

- **TypeScript (`npm run typecheck`):** Passed (0 errors)
- **ESLint (`npm run lint`):** Passed (0 errors, 0 warnings)
- **Vitest Unit & PostgreSQL Integration (`npm run test`):** 4 test files, 14/14 tests passed (Zod validations, RBAC & rate limiting, React UI components, and real PostgreSQL CRUD + multi-tenant isolation)
- **Playwright E2E (`npm run test:e2e`):** 3/3 browser tests passed against production `next start` + PostgreSQL 17
- **Production Build (`npm run build`):** Passed cleanly across all 57 routes
