# Holy Crescent English School platform

This pnpm workspace has two runtime applications and one shared TypeScript package. The three portals share a web deployment. The API is a modular monolith with one relational database. The browser transfers file contents directly to Cloudflare R2.

## System map

```mermaid
flowchart LR
  W["Next.js web · 3000"] -->|HTML and JS| B["Browser · principal, teacher or student"]
  B -->|JSON and session cookie| A["Express API · 4000"]
  A -->|Prisma| D[(PostgreSQL)]
  A -->|issues temporary URLs| B
  B -->|signed PUT and GET| R[(Private R2 bucket)]
  S["@hces/shared"] -.-> W
  S -.-> A
```

Dotted arrows represent package dependencies. The API holds storage credentials. PostgreSQL holds object keys, file metadata and business records.

## Code boundaries

| Area | Responsibility |
|---|---|
| [Web pages](apps/web/src/app) | Next.js 15 App Router, React 19 and Tailwind. Root and login lead to role-specific routes. Dynamic assignment pages use the assignment ID. |
| [Providers](apps/web/src/components/providers.tsx) | TanStack Query, authentication context and toast notifications. The current-user query stays fresh for 60 seconds and treats a failed lookup as signed out. |
| [Portal shell](apps/web/src/components/portal-shell.tsx) | Shared navigation and portal access UI. The API enforces permissions independently. |
| [HTTP client](apps/web/src/lib/api.ts) and [upload client](apps/web/src/lib/upload.ts) | Credentialed API requests, structured errors, signed URL requests and binary uploads. |
| [Shared package](packages/shared/src/index.ts) | Zod schemas, inferred input types and identity contracts used by both applications. |
| [Server](apps/api/src/server.ts) and [app factory](apps/api/src/app.ts) | Start Express 4, configure middleware and mount routers. Tests can construct the app directly. |
| [Routes](apps/api/src/routes) | Most business logic lives in HTTP handlers. They validate inputs, check resource access and call Prisma directly. Principal operations split into users, academics and monitoring. |
| [Services](apps/api/src/services) | Password and session handling, storage signing, in-app notifications and audit logging. These run inside the API process. |
| [Persistence](apps/api/prisma) | Prisma 6 schema, SQL migrations and seed script. [Prisma client](apps/api/src/lib/prisma.ts) supplies database access. |

## Portals and business rules

| Portal | Main operations | Scope |
|---|---|---|
| Principal | Manage accounts, academic years, classes, sections, class teachers, subjects, enrollments and teaching allocations. Monitor assignments and export CSV reports. | School-wide |
| Teacher | View allocated subjects, create and publish work, review the class roster, grade submissions and request revisions. | Teaching allocations and owned assignments |
| Student | View published work, upload answers, review marks and feedback, resubmit when requested. | Active enrollment and personal submissions |

All roles have dashboards and notification pages. Notifications are database records fetched through HTTP. The API supports marking one or all as read.

## Request and session lifecycle

1. The browser calls the API at NEXT_PUBLIC_API_URL. Express applies Helmet, credentialed CORS, a global 500-request limit per 15 minutes, a 2 MB JSON parser and cookie parsing. Mutating API requests with an Origin header are checked against API_CORS_ORIGIN.
2. Login has an additional rate limiter. The [auth service](apps/api/src/services/auth.service.ts) verifies an Argon2id password hash and creates a session. The browser receives an HttpOnly, SameSite=Lax cookie with Secure enabled in production. PostgreSQL stores an HMAC-SHA256 digest of the session token.
3. [Authentication middleware](apps/api/src/middleware/auth.middleware.ts) resolves the session, account, role and profile. Expired sessions and inactive or deleted accounts fail authentication. Role checks precede resource-specific checks in the handlers.
4. Logout revokes the database session and clears the cookie. Unknown routes return 404. [Error middleware](apps/api/src/middleware/errorHandler.ts) formats application errors.

## Assignment lifecycle

```mermaid
sequenceDiagram
  participant P as Principal
  participant T as Teacher
  participant A as API
  participant D as PostgreSQL
  participant S as Student
  P->>A: Enroll student and allocate subject to teacher
  A->>D: Store academic relationships
  T->>A: Create draft or publish directly
  A->>D: Check allocation and save assignment
  opt On publication
    A->>D: Create notifications for active students
  end
  S->>A: Request published assignments
  A->>D: Filter by enrollment
  A-->>S: Assignments and personal submission data
  S->>A: Submit uploaded file metadata
  A->>D: Save submission and files, notify teacher
  T->>A: Review roster and evaluate
  A->>D: Upsert evaluation and update submission status
  A->>D: Notify student
  opt Revision requested
    S->>A: Resubmit
    A->>D: Replace file rows on existing submission
  end
```

- **Allocation versus homework.** TeacherAssignment assigns a teacher to a year, class, section and subject. Assignment represents an individual piece of work and stores those references independently.
- **Visibility.** Assignments have DRAFT, PUBLISHED and ARCHIVED states. The [student context](apps/api/src/routes/student.routes.ts) selects the most recently created active enrollment. Student lists filter for published, undeleted work.
- **Submission.** A missing record can represent outstanding work. A student can submit when no row exists or the existing state is PENDING or RESUBMISSION_REQUESTED. The server compares submission time with the deadline to set SUBMITTED or LATE.
- **Evaluation.** The [teacher handler](apps/api/src/routes/teacher.routes.ts) checks ownership and maximum marks. One transaction saves the evaluation and sets EVALUATED or RESUBMISSION_REQUESTED. UNDER_REVIEW also exists in the schema and dashboard counts. Resubmission reuses the row, so these tables do not provide a complete attempt history.
- **Consistency.** Notification and audit calls occur separately from core writes. A committed change and its side effects can have different outcomes.

## Attachments

1. The browser requests a signed upload URL with name, MIME type, size and purpose. The [file router](apps/api/src/routes/files.routes.ts) permits teachers and principals to request reference uploads and students to request submission uploads.
2. The [storage service](apps/api/src/services/storage.service.ts) generates an object key and signs a PUT. The browser sends bytes directly to R2 and includes the resulting metadata in a separate assignment or submission request.
3. For downloads the API looks up the object key. Principals and the owning teacher can access linked files. Students can access published references for their active enrollment and their own submission files. The browser uses a temporary GET URL.

Before linking attachments the API checks each user and purpose prefix, reads an object range and validates the signature, MIME type and full size. Signed PUT requests require If-None-Match: *. An upload can also succeed before its database write fails. Production planning should include malware scanning and cleanup of unlinked objects.

## Database relationships

The diagram shows foreign keys from the [Prisma schema](apps/api/prisma/schema.prisma). Each edge label names the child field. A parent may have zero or more children unless the child foreign key is unique.

```mermaid
erDiagram
    Role ||--o{ User : roleId
    User ||--o{ Session : userId
    User ||--o| StudentProfile : userId
    User ||--o| TeacherProfile : userId
    AcademicYear ||--o{ Class : academicYearId
    Class ||--o{ Section : classId
    TeacherProfile |o--o{ Section : classTeacherId
    StudentProfile ||--o{ StudentEnrollment : studentId
    AcademicYear ||--o{ StudentEnrollment : academicYearId
    Class ||--o{ StudentEnrollment : classId
    Section ||--o{ StudentEnrollment : sectionId
    TeacherProfile ||--o{ TeacherAssignment : teacherId
    AcademicYear ||--o{ TeacherAssignment : academicYearId
    Class ||--o{ TeacherAssignment : classId
    Section ||--o{ TeacherAssignment : sectionId
    Subject ||--o{ TeacherAssignment : subjectId
    TeacherProfile ||--o{ Assignment : teacherId
    AcademicYear ||--o{ Assignment : academicYearId
    Class ||--o{ Assignment : classId
    Section ||--o{ Assignment : sectionId
    Subject ||--o{ Assignment : subjectId
    Assignment ||--o{ AssignmentFile : assignmentId
    Assignment ||--o{ Submission : assignmentId
    StudentProfile ||--o{ Submission : studentId
    Submission ||--o{ SubmissionFile : submissionId
    Submission ||--o| Evaluation : submissionId
    TeacherProfile ||--o{ Evaluation : evaluatorId
    User ||--o{ Notification : userId
    User |o--o{ AuditLog : actorId
```

Class names are unique within a year and section names within a class. Each student has at most one enrollment per year. A year/class/section/subject combination has one available teacher allocation. Each student has at most one submission per assignment and each submission at most one evaluation.

## HTTP inventory

All paths below include the API prefix. Rows group methods registered on the same path.

| Methods | Path |
|---|---|
| GET | `/api/health` |
| POST | `/api/auth/login` |
| POST | `/api/auth/logout` |
| GET | `/api/auth/me` |
| GET | `/api/files/status` |
| POST | `/api/files/presign-upload` |
| GET | `/api/files/download-url` |
| GET | `/api/notifications` |
| PATCH | `/api/notifications/:id/read` |
| POST | `/api/notifications/read-all` |
| GET, POST | `/api/principal/academic-years` |
| PATCH | `/api/principal/academic-years/:id/set-current` |
| GET, POST | `/api/principal/classes` |
| GET | `/api/principal/completion` |
| POST | `/api/principal/sections` |
| PATCH | `/api/principal/sections/:id/class-teacher` |
| GET, POST | `/api/principal/subjects` |
| PATCH | `/api/principal/subjects/:id` |
| GET, POST | `/api/principal/enrollments` |
| GET, POST | `/api/principal/teacher-assignments` |
| DELETE | `/api/principal/teacher-assignments/:id` |
| GET | `/api/principal/dashboard` |
| GET | `/api/principal/assignments` |
| GET | `/api/principal/reports` |
| GET | `/api/principal/reports/export` |
| GET, POST | `/api/principal/students` |
| PATCH, DELETE | `/api/principal/students/:id` |
| GET, POST | `/api/principal/teachers` |
| PATCH, DELETE | `/api/principal/teachers/:id` |
| GET | `/api/student/dashboard` |
| GET | `/api/student/assignments` |
| GET | `/api/student/assignments/:id` |
| POST | `/api/student/assignments/:id/submit` |
| GET | `/api/teacher/dashboard` |
| GET | `/api/teacher/subjects` |
| GET, POST | `/api/teacher/assignments` |
| PATCH | `/api/teacher/assignments/:id` |
| GET | `/api/teacher/assignments/:id/submissions` |
| POST | `/api/teacher/submissions/:submissionId/evaluate` |

## Development, tests and deployment

Use Node 20+ and pnpm 9+. Follow the [setup instructions](README.md) and [environment template](.env.example). Configure the API database and session secret, build the shared package, migrate and seed PostgreSQL, then start both applications with `pnpm dev`. The web client defaults to http://localhost:4000/api.

| Command | Purpose |
|---|---|
| `pnpm typecheck` | Check shared, API and web TypeScript |
| `pnpm test` | Run [API tests](apps/api/src/__tests__) with Vitest and Supertest. Use a seeded test database because workflow tests write records. |
| `pnpm build` | Build shared, API and web in sequence |
| `pnpm --filter @hces/api exec prisma migrate deploy` | Apply committed migrations to the configured database |

The README proposes Vercel for web, Render or Railway for API, Neon for PostgreSQL and Cloudflare R2 for private files. These are suggested hosting targets. The repository does not establish which services are live.

- Use same-site HTTPS hosts such as school.example.org and api.example.org with the current Lax cookie, or proxy /api through the web origin. Unrelated provider domains can prevent the browser from sending the session cookie on fetch requests even when CORS allows the origin.
- Set NEXT_PUBLIC_API_URL for the browser and API_CORS_ORIGIN for the API. Configure bucket CORS separately for browser PUT and GET requests. Keep DATABASE_URL, SESSION_SECRET and R2 credentials on the server.
- GET /api/health executes a database query and returns 503 on database failure. Its R2 flag checks configuration only. Verify actual uploads and downloads separately.
- Before launch, override seed credentials, configure database backups and test recovery. See [DEMO.md](DEMO.md) for the isolated local launcher and optional OpenNext, Render, Supabase and R2 deployment.
