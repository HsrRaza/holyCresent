# Holy Crescent English School — Academic Management & Learning Platform

A production-oriented School Management & Learning Platform built for **Holy Crescent English School, Ramanagara, Karnataka** (CBSE Affiliation No. `831083`).

---

## Local demonstration

Run `pnpm demo` for an isolated rehearsal with fictional accounts. See [the demo guide](DEMO.md) for prerequisites, logins and optional hosting. [Architecture](ARCHITECTURE.md) covers the schema, HTTP routes and workflows.

## Architecture Overview

- **Monorepo (`pnpm` workspaces)**:
  - `apps/web` — Next.js (App Router, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Zod, Lucide Icons)
  - `apps/api` — Express.js (TypeScript, Prisma ORM, PostgreSQL, Argon2id, HTTP-only Session Cookies, Helmet, Rate Limiting, Cloudflare R2 S3 SDK)
  - `packages/shared` — Shared Zod validation schemas, role enums, and TypeScript contracts

### Three Independent Role Portals
1. **Principal / Admin (`/principal`)**: Dashboard analytics, Student & Teacher management, Academic Years, Classes, Sections, Class Teachers, Subjects, Teacher Allocations, Assignment Monitoring, and CSV Reports.
2. **Teacher (`/teacher`)**: Assigned Subjects ("My Subjects"), Assignment Creation (Draft/Publish/Archive + R2 reference images/PDFs), Submission Monitoring Table, Individual Submission Viewer (image zoom, multi-page review, PDF preview/download), Marks, Feedback, and Resubmission Workflow.
3. **Student (`/student`)**: Mobile-first dashboard, Assignment cards, Assignment detail view, Multi-photo/PDF upload to Cloudflare R2 with preview, submission tracking, marks & feedback view, and teacher-permitted resubmission.

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- `pnpm >= 9`
- PostgreSQL `16+` (or Docker)

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `apps/api/.env` and `apps/web/.env.local`:
```bash
cp .env.example apps/api/.env
```
Update `DATABASE_URL` and `SESSION_SECRET` in `apps/api/.env`.

### 3. Run Database Migrations & Seed Initial Principal Account
```bash
pnpm --filter @hces/shared build
pnpm --filter @hces/api exec prisma migrate dev
pnpm --filter @hces/api db:seed
```
Default seeded Principal account (override via `SEED_PRINCIPAL_EMAIL` / `SEED_PRINCIPAL_PASSWORD` before seeding):
- **Email**: `principal@holycrescentschool.co.in`
- **Password**: `ChangeMe@2026!` *(change immediately after first login in production)*

### 4. Start Development Servers
```bash
pnpm dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000/api/health`

---

## Cloudflare R2 Configuration

1. Create a **private** R2 bucket in the Cloudflare Dashboard (e.g. `holycrescent-academic-files`).
2. Create an R2 API Token with **Object Read & Write** permissions scoped to that bucket.
3. Configure CORS on the R2 bucket to allow `PUT` and `GET` with `Content-Type` and `If-None-Match` request headers from your frontend origin (`http://localhost:3000` in dev, `https://your-domain.vercel.app` in prod).
4. Set these variables in `apps/api/.env`:
   ```env
   R2_ACCOUNT_ID="your_cloudflare_account_id"
   R2_ACCESS_KEY_ID="your_r2_access_key_id"
   R2_SECRET_ACCESS_KEY="your_r2_secret_access_key"
   R2_BUCKET_NAME="holycrescent-academic-files"
   MAX_UPLOAD_FILE_SIZE_MB="10"
   SIGNED_URL_TTL_SECONDS="300"
   ```
   > **Note**: When R2 credentials are omitted, `/api/files/presign-upload` returns HTTP `503 R2_NOT_CONFIGURED` rather than faking uploads.

---

## Testing

Run the automated backend unit, RBAC, and end-to-end workflow tests:
```bash
pnpm test
```
Run typechecking and production builds across all packages:
```bash
pnpm typecheck
pnpm build
```

---

## Production Deployment

- **Database (Neon PostgreSQL)**: Create a Neon project, copy the pooled connection string into `DATABASE_URL`, and run `pnpm --filter @hces/api exec prisma migrate deploy`.
- **Backend (Render / Railway)**: Deploy `apps/api` with build command `pnpm install && pnpm --filter @hces/shared build && pnpm --filter @hces/api build` and start command `pnpm --filter @hces/api start`. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `API_CORS_ORIGIN=https://your-frontend-domain`.
- **Frontend (Vercel)**: Deploy `apps/web` with `NEXT_PUBLIC_API_URL=https://your-api-domain/api`.

---

## Security Checklist

- [x] Argon2id password hashing (`argon2`)
- [x] Database-backed revocable sessions with `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies
- [x] Backend RBAC (`requireAuth`, `requireRole`) and per-resource ownership checks on every endpoint
- [x] Origin/CSRF check on state-changing `/api` requests
- [x] Helmet security headers & Express rate limiting (with stricter limiter on `/api/auth/login`)
- [x] Zod schema validation on all API inputs
- [x] Private R2 bucket with presigned `PUT` and authorization-checked signed `GET` URLs
- [x] Magic-byte validation helper for JPEG, PNG, WebP, and PDF
- [x] Audit logging (`AuditLog` table) for logins, user management, assignments, submissions, and evaluations
- [ ] **Production Ops**: Configure automated daily Neon/PostgreSQL `pg_dump` backups and rotate `SESSION_SECRET` & R2 keys periodically.
