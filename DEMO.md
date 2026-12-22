# Holy Crescent demonstration

## Start the local presentation

On this Linux machine run `pnpm demo` from the repository root. On a fresh checkout install Node 22+, pnpm 10, Bash and PostgreSQL 16 with pg_config, then run `pnpm install --frozen-lockfile` first. The launcher creates a private PostgreSQL cluster and an S3-compatible file emulator under the ignored .demo-data directory. It builds the frontend and API if needed. Wait for the ready message, then open [the login page](http://127.0.0.1:3301/login).

| Role | Username | Suggested demonstration |
|---|---|---|
| Principal | principal@demo.example | Class lists and completion chart |
| Teacher | teacher1@demo.example | Mathematics · Class 6 A |
| Student | student8@demo.example | Submit new work |
| Student | student1@demo.example | Existing grades |

Local-only password for these fictional accounts is `Crescent!Demo72`. Use separate browser profiles or different browsers. Two windows in the same private browsing session can share a cookie. Choose a future deadline in IST. Use a sample JPEG, PNG, WebP or PDF. A desktop browser can use its file picker for the camera input. Use device emulation to show the phone layout. Loopback access is limited to this machine.

Stop with Ctrl+C in the launcher terminal. Rerun `pnpm demo` to resume with saved work and fresh login sessions. If already running, keep that terminal open. Ports 3301, 4401 and 4572 must be free. Avoid concurrent web builds. The local S3 emulator uses well-known test credentials and is suitable only for fictional files. Do not expose its ports or use private school records. The launcher does not use your configured school database or R2 bucket.

## Optional cloud deployment

### Prepare an isolated database

Use a new empty PostgreSQL database dedicated to fictional data. For Supabase use a separate free project and the session pooler connection string on port 5432 with TLS, an encoded password and a small connection limit. Keep DATABASE_URL private. See the [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma). Run with Node 22 and pnpm 10.19.0 from the workspace root.

```bash
pnpm install --frozen-lockfile
pnpm --filter @hces/shared build
pnpm --filter @hces/api db:generate
read -rsp "Empty demo database URL: " DATABASE_URL
export DATABASE_URL
pnpm --filter @hces/api db:migrate:deploy
read -rsp "New demo-only password (12+ characters): " DEMO_PASSWORD
export DEMO_PASSWORD
DEMO_ONLY=yes pnpm --filter @hces/api db:demo
unset DEMO_PASSWORD
```

Run the demo seed once. It refuses populated role, subject or academic year tables. Skip the regular seed in this environment. Never use the QA test suite on school or demo records. Tests need a separate migrated database with the regular seed.

The accounts are principal@demo.example, teacher1@demo.example through teacher5@demo.example and student1@demo.example through student30@demo.example. All use the supplied demo password. Pending work is represented by missing submissions. Seeded answers contain notes, without fabricated storage links.

## Deploy the API

1. Connect the repository to Render using [render.yaml](render.yaml). Select the free instance. Enter the dedicated database URL, the exact future HTTPS Worker origin in API_CORS_ORIGIN and the four R2 values prompted by the blueprint. The blueprint generates SESSION_SECRET. Leave COOKIE_DOMAIN unset. The start command applies pending migrations.
2. Use a private demo bucket in the existing R2 account with a read/write token scoped to it. Configure R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY on the API only. Leave R2_ENDPOINT unset for the default endpoint. Use this CORS policy after replacing the example origin.
```json
[{"AllowedOrigins":["https://holy-crescent-demo.YOUR-SUBDOMAIN.workers.dev"],"AllowedMethods":["PUT","GET","HEAD"],"AllowedHeaders":["Content-Type","If-None-Match"],"MaxAgeSeconds":600}]
```
3. Check /api/health and perform a real upload and signed download before the meeting. The health response reports storage configuration only. Visit the API before presenting because [Render Free](https://render.com/docs/free) can sleep.

## Deploy the web app

Set API_ORIGIN to the HTTPS Render origin without /api or a trailing slash. Build with NEXT_PUBLIC_API_URL=/api to send cookies through the same-origin proxy. Only the API origin and relative path belong in the web build. Use a Cloudflare account with access to the intended Worker namespace.
```bash
export API_ORIGIN=https://YOUR-API.onrender.com
export NEXT_PUBLIC_API_URL=/api
pnpm --filter @hces/web worker:build
pnpm --filter @hces/web exec wrangler deploy --dry-run
pnpm --filter @hces/web worker:deploy
```
Check the compressed bundle against [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and verify plan headroom on all accounts before publishing. If Workers cannot run the app, keep the API on Render and serve the web locally with the same build variables and `pnpm --filter @hces/web dev`. Add http://localhost:3000 to API and bucket origins for that rehearsal. For offline presentation use the local launcher at the top of this guide. Do not switch to a paid plan automatically.

## Rehearsal with real R2

For a local API set apps/api/.env using .env.example, a unique SESSION_SECRET, the demo DATABASE_URL, PORT=4000, COOKIE_SECURE=false, NODE_ENV=development and API_CORS_ORIGIN=http://localhost:3000. Allow that origin in bucket CORS. Use private R2 credentials for uploads. Keep the web and API settings separate.

```bash
API_ORIGIN=http://localhost:4000 NEXT_PUBLIC_API_URL=/api pnpm dev
```

Use three browser profiles to avoid sharing a session. Show principal → Students → Class 6 A. As teacher1 publish Mathematics for Class 6 A with a future IST deadline and a photo. As student8 open the assignment, check the reference, add a photo, confirm and show the receipt. Review as teacher1 and enter marks and feedback. Refresh student8's result and the principal completion report. Use student1 to show existing evaluated work.

## After the demonstration

Retire demo logins and remove the demo resources when no longer needed. Before admitting real students, provision separate production resources and credentials, test database restores, add monitoring, upload quotas and malware scanning, load-test reports and document retention. Reconcile R2 keys under assignments/ and submissions/ with AssignmentFile and SubmissionFile. Inventory abandoned, removed and superseded objects after a grace period and recheck references before deletion. No automatic cleanup runs today.

## Files changed for the demo

### New files

- `DEMO.md`
- `apps/api/prisma/demo.ts`
- `apps/api/prisma/tsconfig.json`
- `apps/api/src/__tests__/attachments.test.ts`
- `apps/web/open-next.config.ts`
- `apps/web/src/app/error.tsx`
- `apps/web/src/app/loading.tsx`
- `apps/web/src/components/attachment-picker.tsx`
- `apps/web/src/components/completion.tsx`
- `apps/web/src/components/modal.tsx`
- `apps/web/wrangler.jsonc`
- `render.yaml`
- `scripts/demo-store.cjs`
- `scripts/demo.sh`

### Updated files

- `.gitignore`
- `README.md`
- `apps/api/package.json`
- `apps/api/src/__tests__/workflow.test.ts`
- `apps/api/src/middleware/auth.middleware.ts`
- `apps/api/src/routes/principal/academics.routes.ts`
- `apps/api/src/routes/principal/monitoring.routes.ts`
- `apps/api/src/routes/principal/users.routes.ts`
- `apps/api/src/routes/student.routes.ts`
- `apps/api/src/routes/teacher.routes.ts`
- `apps/api/src/server.ts`
- `apps/api/src/services/storage.service.ts`
- `apps/web/next.config.ts`
- `apps/web/package.json`
- `apps/web/src/app/globals.css`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/login/page.tsx`
- `apps/web/src/app/page.tsx`
- `apps/web/src/app/principal/academics/page.tsx`
- `apps/web/src/app/principal/assignments/page.tsx`
- `apps/web/src/app/principal/page.tsx`
- `apps/web/src/app/principal/reports/page.tsx`
- `apps/web/src/app/principal/students/page.tsx`
- `apps/web/src/app/principal/subjects/page.tsx`
- `apps/web/src/app/principal/teachers/page.tsx`
- `apps/web/src/app/student/assignments/[id]/page.tsx`
- `apps/web/src/app/student/assignments/page.tsx`
- `apps/web/src/app/student/page.tsx`
- `apps/web/src/app/teacher/assignments/[id]/page.tsx`
- `apps/web/src/app/teacher/assignments/page.tsx`
- `apps/web/src/app/teacher/page.tsx`
- `apps/web/src/app/teacher/subjects/page.tsx`
- `apps/web/src/components/notifications-view.tsx`
- `apps/web/src/components/portal-shell.tsx`
- `apps/web/src/components/providers.tsx`
- `apps/web/src/components/ui/badge.tsx`
- `apps/web/src/components/ui/button.tsx`
- `apps/web/src/components/ui/input.tsx`
- `apps/web/src/lib/upload.ts`
- `apps/web/src/lib/utils.ts`
- `apps/web/tsconfig.json`
- `package.json`
- `packages/shared/src/index.ts`
- `pnpm-lock.yaml`

The [architecture guide](ARCHITECTURE.md) from the earlier review now includes the completion endpoint, upload checks and local deployment notes.
