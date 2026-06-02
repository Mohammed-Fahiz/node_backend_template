# Node Backend Template — Complete Project Guide

A production-grade backend boilerplate built with **Node.js · TypeScript · Fastify · PostgreSQL · Drizzle ORM · Zod · JWT**, designed around a **feature-based + layered architecture** suitable for SaaS and enterprise applications.

> This document is the single source of truth for the architecture, conventions, package choices, workflows, and how to add new features. It is written to be copy-pasted into Notion.

---

## Table of Contents

1. [Goals & Design Principles](#1-goals--design-principles)
2. [Tech Stack & Why Each Package](#2-tech-stack--why-each-package)
3. [Folder Structure (Top to Bottom)](#3-folder-structure-top-to-bottom)
4. [Architectural Layers](#4-architectural-layers)
5. [Core Building Blocks](#5-core-building-blocks)
6. [Database Layer](#6-database-layer)
7. [Module Anatomy (Vertical Slice)](#7-module-anatomy-vertical-slice)
8. [Request Lifecycle](#8-request-lifecycle)
9. [Authentication & Authorization](#9-authentication--authorization)
10. [Validation & OpenAPI Workflow](#10-validation--openapi-workflow)
11. [Error Handling Strategy](#11-error-handling-strategy)
12. [Logging & Observability](#12-logging--observability)
13. [Security Defaults](#13-security-defaults)
14. [Configuration Management](#14-configuration-management)
15. [Realtime & Background Jobs](#15-realtime--background-jobs)
16. [Testing Strategy](#16-testing-strategy)
17. [Build, Run, Deploy](#17-build-run-deploy)
18. [Developer Workflow (Day-to-Day)](#18-developer-workflow-day-to-day)
19. [Adding a New Feature — Step-by-Step](#19-adding-a-new-feature--step-by-step)
20. [Common Use Cases & Recipes](#20-common-use-cases--recipes)
21. [Scalability Roadmap](#21-scalability-roadmap)
22. [Conventions & Best Practices](#22-conventions--best-practices)
23. [Glossary](#23-glossary)

---

## 1. Goals & Design Principles

The boilerplate optimizes for these properties, in order:

1. **Type safety end-to-end** — one schema (Zod) drives validation, TypeScript inference, and OpenAPI docs. Zero drift.
2. **Separation of concerns** — transport, business rules, and data access never mix.
3. **Vertical slicing** — features live in `modules/<feature>/`. You can delete a folder to remove a feature.
4. **Replaceability** — the ORM, queue, cache, and transport are isolated behind boundaries.
5. **Operational hygiene** — graceful shutdown, structured logs, request correlation, health checks, secret redaction.
6. **Boring defaults** — no exotic patterns; anyone familiar with Node/Fastify can navigate in an hour.

**Dependency rule (one-directional):**

```
plugins  ──►  core
modules  ──►  core, db
core     ──►  (nothing app-specific)
db       ──►  core
app.ts   ──►  everything (composition root)
```

If you ever feel like importing from `modules/` into `core/`, you have a layering violation.

---

## 2. Tech Stack & Why Each Package

### Runtime & Language

| Package      | Purpose                                                        |
| ------------ | -------------------------------------------------------------- |
| `node` ≥ 20  | Native ESM, modern fetch, `node:test` available if ever needed |
| `typescript` | Strict typing; `strict`, `noUncheckedIndexedAccess`, etc.      |
| `tsx`        | Zero-config TS runner for `dev` and CLI scripts (migrate/seed) |
| `tsc-alias`  | Rewrites `@core/*` → relative paths after `tsc` build          |

### HTTP Framework

| Package                     | Purpose                                                              |
| --------------------------- | -------------------------------------------------------------------- |
| `fastify`                   | High-performance HTTP server with a plugin system & rich hook model  |
| `fastify-type-provider-zod` | Lets routes use Zod schemas for body/params/query/response + OpenAPI |
| `@fastify/sensible`         | `httpErrors.*` helpers (kept available, AppError is preferred)       |

### Validation

| Package | Purpose                                                                |
| ------- | ---------------------------------------------------------------------- |
| `zod`   | Schemas for env, DTOs, request/response, with TS inference (`z.infer`) |

### Database & ORM

| Package       | Purpose                                                            |
| ------------- | ------------------------------------------------------------------ |
| `postgres`    | Fast `postgres-js` driver — used as Drizzle's transport            |
| `drizzle-orm` | Type-safe SQL builder & ORM — schemas are first-class TS           |
| `drizzle-kit` | CLI: `generate` SQL from schema diffs, `migrate`, `studio`, `push` |
| `drizzle-zod` | Generate Zod schemas from Drizzle tables when useful               |
| `pg`          | Available for tooling that expects node-postgres types             |

### Auth & Security

| Package               | Purpose                                                   |
| --------------------- | --------------------------------------------------------- |
| `@fastify/jwt`        | Verify access tokens, exposes `request.server.jwt.verify` |
| `jsonwebtoken`        | Signs both access and refresh JWTs (separate secrets)     |
| `bcrypt`              | Password hashing with tunable cost factor                 |
| `@fastify/cookie`     | Signed HttpOnly cookies (access + refresh tokens)         |
| `@fastify/helmet`     | Standard security headers (CSP, HSTS, frame-ancestors…)   |
| `@fastify/cors`       | Allow-listed CORS with credentials                        |
| `@fastify/rate-limit` | Per-IP request throttling                                 |
| `nanoid`              | Short unique IDs (request IDs, refresh JTI)               |

### Docs

| Package               | Purpose                                      |
| --------------------- | -------------------------------------------- |
| `@fastify/swagger`    | OpenAPI 3 generator (consumes route schemas) |
| `@fastify/swagger-ui` | Serves Swagger UI at `/docs`                 |

### Realtime

| Package              | Purpose                                           |
| -------------------- | ------------------------------------------------- |
| `@fastify/websocket` | WebSocket support, integrated with Fastify routes |

### Logging

| Package       | Purpose                                                |
| ------------- | ------------------------------------------------------ |
| `pino`        | Structured JSON logger (very fast, child-logger model) |
| `pino-pretty` | Human-readable output in development                   |

### Config

| Package  | Purpose                       |
| -------- | ----------------------------- |
| `dotenv` | Load `.env` files in dev/test |

### Tooling

| Package               | Purpose                                  |
| --------------------- | ---------------------------------------- |
| `vitest`              | Test runner (ESM-first, Vite ecosystem)  |
| `@vitest/coverage-v8` | Coverage via V8                          |
| `eslint`              | Linting (with TypeScript + import rules) |
| `prettier`            | Formatter                                |
| `husky`               | Git hooks                                |
| `lint-staged`         | Run linters on staged files only         |

---

## 3. Folder Structure (Top to Bottom)

```
node_backend_template/
├── .github/workflows/ci.yml           # Typecheck → lint → migrate → test → build
├── .husky/pre-commit                  # Runs lint-staged
├── .vscode/                           # Recommended extensions + workspace settings
├── src/
│   ├── config/
│   │   ├── env.ts                     # Zod-validated env, exits if invalid
│   │   └── index.ts
│   ├── core/
│   │   ├── constants/index.ts         # HTTP codes, error codes, roles, cookie names
│   │   ├── errors/
│   │   │   ├── app-error.ts           # AppError + Validation/Auth/NotFound/Conflict/...
│   │   │   └── index.ts
│   │   ├── logger/
│   │   │   ├── logger.ts              # Pino with redaction + pretty in dev
│   │   │   └── index.ts
│   │   ├── middleware/
│   │   │   ├── auth.ts                # authenticate, requireRoles, requirePermissions
│   │   │   ├── error-handler.ts       # globalErrorHandler + notFoundHandler
│   │   │   ├── request-id.ts          # x-request-id propagation
│   │   │   └── index.ts
│   │   ├── security/
│   │   │   ├── password.ts            # bcrypt hash/verify
│   │   │   └── index.ts
│   │   ├── types/
│   │   │   ├── common.ts              # Brand, DeepPartial, Writable, UUID
│   │   │   └── index.ts
│   │   └── utils/
│   │       ├── pagination.ts          # paginationQuerySchema + toPaginationParams
│   │       ├── response.ts            # successResponse / errorResponse / paginatedResponse
│   │       ├── try-catch.ts
│   │       └── index.ts
│   ├── db/
│   │   ├── drizzle.config.ts          # Used by drizzle-kit CLI
│   │   ├── client.ts                  # pg pool + drizzle() + ping/close
│   │   ├── base-repository.ts         # Generic CRUD + soft delete + pagination
│   │   ├── transaction.ts             # withTransaction()
│   │   ├── migrate.ts                 # CLI: apply migrations
│   │   ├── seeds/index.ts             # Seed admin user
│   │   ├── migrations/                # Generated SQL
│   │   └── schema/
│   │       ├── _base.ts               # baseColumns (id, createdAt, updatedAt, deletedAt)
│   │       ├── users.ts               # users + refresh_tokens tables + relations
│   │       └── index.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.schema.ts
│   │   │   ├── refresh-token.repository.ts
│   │   │   ├── auth.service.ts        # JWT issuing + rotation + reuse detection
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.route.ts
│   │   │   └── index.ts
│   │   ├── users/
│   │   │   ├── user.schema.ts
│   │   │   ├── user.types.ts
│   │   │   ├── user.permission.ts
│   │   │   ├── user.mapper.ts
│   │   │   ├── user.repository.ts
│   │   │   ├── user.service.ts
│   │   │   ├── user.controller.ts
│   │   │   ├── user.route.ts
│   │   │   └── index.ts
│   │   └── health/
│   │       ├── health.route.ts
│   │       └── index.ts
│   ├── plugins/
│   │   ├── security.ts                # helmet, cors, cookie, jwt, rate-limit, sensible
│   │   ├── swagger.ts                 # OpenAPI + Swagger UI at /docs
│   │   └── index.ts
│   ├── websocket/index.ts             # @fastify/websocket scaffolding
│   ├── jobs/index.ts                  # Job registry stub
│   ├── docs/                          # ADRs / diagrams
│   ├── app.ts                         # Build Fastify, register plugins + routes
│   └── server.ts                      # Bootstrap + graceful shutdown
├── tests/
│   ├── setup.ts                       # Test env defaults
│   └── unit/response.test.ts          # Example unit test
├── Dockerfile                         # Multi-stage prod image
├── docker-compose.yml                 # Postgres + Redis + API
├── ecosystem.config.cjs               # PM2 cluster config
├── tsconfig.json                      # Strict + path aliases
├── tsconfig.build.json                # Excludes tests/specs
├── vitest.config.ts                   # Mirrors path aliases
├── .env.example
├── .eslintrc.cjs
├── .prettierrc
└── package.json                       # ESM, scripts, deps
```

---

## 4. Architectural Layers

### Layered (per-feature)

```
Route (HTTP + OpenAPI schema)
   │
   ▼
Controller (parse req → call service → format response)
   │
   ▼
Service (business rules, transactions, orchestration)
   │
   ▼
Repository (data access, extends BaseRepository)
   │
   ▼
Database (Postgres via Drizzle)
```

### Feature-based (across the app)

Every business capability is a folder under `modules/`. Inside, the layered files above. A feature is a unit of ownership: you can move, replace, or extract it.

### Why both?

- **Layered** prevents mixing transport concerns with business rules.
- **Feature-based** prevents the "models/, services/, controllers/" sprawl where unrelated things share a folder. Easy to grow to dozens of features without losing your mind.

---

## 5. Core Building Blocks

### `core/constants/`

Centralized magic values: `HTTP_STATUS`, `ERROR_CODES`, `COOKIE_NAMES`, `ROLES`. Always import from here — never hard-code `401` or `'admin'` in business code.

### `core/errors/`

```ts
class AppError extends Error {
  statusCode: number;
  code: ErrorCode;
  details?: unknown;
  isOperational: boolean;
}
```

Subclasses: `ValidationError (422)`, `AuthenticationError (401)`, `AuthorizationError (403)`, `NotFoundError (404)`, `ConflictError (409)`, `BadRequestError (400)`, `DatabaseError (500, isOperational=false)`.

**Rule:** services throw these. The global handler maps them to responses. Never `reply.code(401).send(...)` from inside a service.

### `core/middleware/`

- `authenticate` — verifies JWT from `Authorization: Bearer …` **or** the `access_token` cookie, attaches `request.user`.
- `requireRoles(...roles)` — guards by role.
- `requirePermissions(...perms)` — guards by fine-grained permission string.
- `globalErrorHandler` — single funnel for ZodError, AppError, Fastify validation, rate-limit 429, Postgres `23505`, and unknown errors. Always returns the standard envelope with `requestId`.
- `notFoundHandler` — returns the same envelope for unknown routes.
- `registerRequestId` — adopts `x-request-id` from upstream or generates a nanoid; echoes it on the response.

### `core/utils/response.ts`

```ts
successResponse(data, meta?)       // { success: true, data, meta? }
errorResponse(message, code, errors?, requestId?)
paginatedResponse(items, page, pageSize, total)
```

Use these everywhere — clients can rely on the same envelope.

### `core/utils/pagination.ts`

```ts
paginationQuerySchema; // page, pageSize, sortBy, sortOrder, search
toPaginationParams(q); // → { limit, offset, sortBy, sortOrder, search }
```

### `core/security/password.ts`

`hashPassword(plain) / verifyPassword(plain, hash)` using bcrypt with rounds from env.

### `core/logger/`

A configured Pino instance. Already redacts `authorization`, `cookie`, `password`, `token`, `refreshToken`. Inject child loggers with context where useful.

---

## 6. Database Layer

### `client.ts`

Creates a `postgres-js` pool sized by `DATABASE_POOL_MAX`, wraps it with Drizzle, exports `db`, `closeDatabase()`, `pingDatabase()`.

### `schema/_base.ts`

```ts
export const baseColumns = {
  id: uuid().primaryKey().defaultRandom(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  deletedAt: timestamp({ withTimezone: true }),
};
```

Every business table spreads `...baseColumns`. This guarantees:

- UUID primary key
- Auto-managed timestamps
- Soft delete column

### `base-repository.ts`

Generic CRUD that:

- Filters out soft-deleted rows on every read.
- Accepts an optional `Executor` (DB or transaction) so the same call works inside `withTransaction`.
- Provides `findById, list, count, create, update, softDelete, hardDelete`.

### `transaction.ts`

```ts
await withTransaction(async (tx) => {
  await repoA.create(..., tx);
  await repoB.update(..., tx);
});
```

If you already have a `tx`, pass it as the second arg — no nested `BEGIN`.

### Migration workflow

```bash
# 1. Edit a file under src/db/schema/
# 2. Generate SQL from the diff
npm run db:generate
# 3. Apply
npm run db:migrate
```

Never edit generated SQL by hand. Commit both schema changes and the generated migration.

---

## 7. Module Anatomy (Vertical Slice)

Every module follows this contract:

```
modules/<feature>/
├── <feature>.schema.ts        Zod schemas (input + output + path/query params)
├── <feature>.types.ts         Internal TS types for the feature
├── <feature>.permission.ts    Permission string constants
├── <feature>.mapper.ts        Row → DTO transforms (hides internal columns)
├── <feature>.repository.ts    Data access (extends BaseRepository)
├── <feature>.service.ts       Business rules, validation of invariants, transactions
├── <feature>.controller.ts    Thin: parse → call service → respond
├── <feature>.route.ts         Fastify routes + OpenAPI schemas + middleware
└── index.ts                   Barrel export
```

**Responsibilities:**

| File         | Knows about…                          | Does NOT know about…       |
| ------------ | ------------------------------------- | -------------------------- |
| `schema`     | Zod, request/response shape           | Drizzle, Fastify internals |
| `mapper`     | DB row shape, DTO shape               | HTTP                       |
| `repository` | Drizzle, schema tables                | HTTP, business rules       |
| `service`    | Repositories, other services, errors  | Fastify, cookies, headers  |
| `controller` | Fastify req/reply, mappers, response  | SQL, password hashing      |
| `route`      | Fastify, OpenAPI metadata, middleware | Business logic             |

---

## 8. Request Lifecycle

```
1. Client sends HTTP request
        │
2. Fastify onRequest hook → registerRequestId (adopts or generates x-request-id)
        │
3. Rate limit check (@fastify/rate-limit, per IP)
        │
4. CORS / Helmet headers applied
        │
5. Route matched
        │
6. preValidation: cookies parsed; if route declares onRequest [authenticate], JWT verified
        │
7. validatorCompiler (Zod) parses params, query, body — invalid → 422 with details
        │
8. Controller called → invokes Service
        │
9. Service runs business logic → calls Repository → Drizzle → Postgres
        │
10. Controller wraps result in successResponse / paginatedResponse
        │
11. serializerCompiler (Zod) strips unknown properties on the way out
        │
12. Response sent with x-request-id header
        │
13. Any throw at any point → globalErrorHandler → standard envelope + logged with requestId
```

---

## 9. Authentication & Authorization

### Tokens

- **Access JWT** — short-lived (default 15 min), signed with `JWT_ACCESS_SECRET`. Carries `sub`, `email`, `role`, optional `permissions`.
- **Refresh JWT** — long-lived (default 7 days), signed with `JWT_REFRESH_SECRET`. Only its **SHA-256 hash** is stored in `refresh_tokens` along with `expiresAt`, `revokedAt`, `replacedById`, `userAgent`, `ip`.

### Endpoints

| Method | Path                    | Purpose                                      |
| ------ | ----------------------- | -------------------------------------------- |
| POST   | `/api/v1/auth/register` | Create user + issue token pair               |
| POST   | `/api/v1/auth/login`    | Verify credentials + issue token pair        |
| POST   | `/api/v1/auth/refresh`  | Rotate refresh token, issue new pair         |
| POST   | `/api/v1/auth/logout`   | Revoke current refresh token + clear cookies |
| GET    | `/api/v1/auth/me`       | Current user                                 |

### Storage & Transport

- Tokens are set as **HttpOnly, SameSite=Lax** cookies (`secure` toggled by env) **and** returned in the response body — so SPAs use cookies and native/mobile clients use `Authorization: Bearer …`.

### Rotation & Reuse Detection

On `/refresh`:

1. Verify the refresh JWT signature.
2. Look up its **hash** in `refresh_tokens` where `revokedAt IS NULL AND expiresAt > now()`.
3. If not found → assume **token theft**: revoke **all** active refresh tokens for that user.
4. If found → issue a new pair, mark the old one revoked with `replacedById` pointing at the new one's id.

### Guards

```ts
// route file
onRequest: [authenticate, requireRoles('admin')];
onRequest: [authenticate, requirePermissions('users:write')];
```

---

## 10. Validation & OpenAPI Workflow

One Zod schema serves four purposes:

1. **Runtime validation** — `validatorCompiler` parses params/query/body.
2. **TS inference** — `z.infer<typeof schema>` becomes the controller's input type.
3. **OpenAPI generation** — `jsonSchemaTransform` converts schemas to JSON Schema for Swagger.
4. **Response serialization** — `serializerCompiler` strips extra fields on the way out.

Example:

```ts
const createUserBodySchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  password: z.string().min(8).max(128),
});

r.post(
  '/',
  {
    schema: {
      tags: ['Users'],
      body: createUserBodySchema,
      response: { 201: userResponseSchema },
    },
  },
  userController.create,
);
```

Swagger UI is auto-served at `/docs`. Edit a schema → docs update on next reload. **No separate OpenAPI file to maintain.**

---

## 11. Error Handling Strategy

```
throw new ConflictError('Email already in use')
       │
       ▼
globalErrorHandler matches subclass
       │
       ▼
Logs at warn (4xx) or error (5xx) with requestId
       │
       ▼
Replies with:
{
  "success": false,
  "code": "CONFLICT",
  "message": "Email already in use",
  "errors": <optional>,
  "requestId": "<id>"
}
```

| Source                      | Status | Code                                 |
| --------------------------- | ------ | ------------------------------------ |
| `ZodError`                  | 422    | `VALIDATION_ERROR`                   |
| Fastify built-in validation | 422    | `VALIDATION_ERROR`                   |
| `AppError` subclass         | as set | as set                               |
| `@fastify/rate-limit`       | 429    | `RATE_LIMIT`                         |
| Postgres `23505`            | 409    | `CONFLICT`                           |
| Other Postgres errors       | 500    | `DATABASE_ERROR`                     |
| Unknown                     | 500    | `INTERNAL_ERROR` (sanitized message) |

---

## 12. Logging & Observability

- **Pino** with ISO timestamps, structured JSON in prod, pretty-printed in dev.
- Request logs auto-include `req.id` (the request ID).
- Sensitive fields are redacted (`authorization`, `cookie`, `password`, `token`, `refreshToken`).
- Every error response carries the same `requestId` returned in the `x-request-id` header → grep logs in one shot.
- Health endpoint: `GET /health` → 200 `ok` or 503 `degraded` based on DB ping.

For production, ship logs to Loki / Datadog / CloudWatch and alert on the health endpoint.

---

## 13. Security Defaults

| Measure                        | Where                                     |
| ------------------------------ | ----------------------------------------- |
| Helmet (CSP, HSTS, frameguard) | `plugins/security.ts`                     |
| CORS allow-list                | `plugins/security.ts`                     |
| Per-IP rate limit              | `plugins/security.ts`                     |
| Signed HttpOnly cookies        | `@fastify/cookie`                         |
| `secure` cookies in prod       | `COOKIE_SECURE=true`                      |
| `SameSite=Lax`                 | cookie defaults                           |
| bcrypt password hashing        | `core/security/password.ts`               |
| Separate JWT secrets           | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` |
| Refresh token theft detection  | `auth.service.ts`                         |
| 1 MiB body limit               | `app.ts` (`bodyLimit`)                    |
| Input sanitization             | Zod + AJV `removeAdditional: 'all'`       |
| Secret redaction in logs       | `core/logger/logger.ts`                   |

**CSRF:** the API is cookie-based for browsers, so put your SPA on a known origin and add CSRF tokens for state-changing requests if exposed cross-site. Mobile/native clients using `Authorization: Bearer` are exempt.

---

## 14. Configuration Management

- All env vars are declared and validated in [src/config/env.ts](src/config/env.ts) with Zod.
- On invalid env at boot, the process **exits with a clear error** before any side effects.
- Code imports `env`, never `process.env`.

Required vars (see `.env.example`):

```
NODE_ENV, PORT, HOST, API_PREFIX, LOG_LEVEL
DATABASE_URL, DATABASE_POOL_MAX
JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, JWT_ACCESS_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN
COOKIE_SECRET, COOKIE_DOMAIN, COOKIE_SECURE
CORS_ORIGINS
RATE_LIMIT_MAX, RATE_LIMIT_WINDOW
BCRYPT_ROUNDS
```

Secrets must be ≥ 32 chars.

---

## 15. Realtime & Background Jobs

### WebSockets

`src/websocket/index.ts` registers `@fastify/websocket` with a sample `/ws/echo` channel. For multi-instance deployments, place a **Redis pub/sub** (or NATS/Kafka) behind the handlers so events fan out across all workers.

### Jobs

`src/jobs/index.ts` is a tiny in-process registry (`registerJob`, `runJob`). Recommended adoption path:

- **BullMQ** on Redis for general queues.
- **pg-boss** if you don't want to add Redis.
- Run workers from a separate entrypoint (e.g. `dist/worker.js`) so they scale independently from the HTTP API.

---

## 16. Testing Strategy

- **Vitest** is the runner. Path aliases mirror `tsconfig.json` in `vitest.config.ts`.
- **`tests/setup.ts`** seeds safe test env vars before any module loads.
- **Unit tests** — pure functions and services (with stub repos).
- **Integration tests** — spin up Fastify with `buildApp()` and call `app.inject({ method, url, payload })`. Use a dedicated test database; wrap each test in a transaction that rolls back, or run migrations + truncate between tests.

Run:

```bash
npm test                # one-shot
npm run test:watch
npm run test:coverage
```

---

## 17. Build, Run, Deploy

### NPM Scripts

| Script              | Does                                       |
| ------------------- | ------------------------------------------ |
| `dev`               | `tsx watch src/server.ts` — hot reload     |
| `build`             | `tsc -p tsconfig.build.json && tsc-alias`  |
| `start`             | `node dist/server.js`                      |
| `typecheck`         | `tsc --noEmit`                             |
| `lint` / `lint:fix` | ESLint                                     |
| `format`            | Prettier write                             |
| `test`              | Vitest                                     |
| `db:generate`       | `drizzle-kit generate` from current schema |
| `db:migrate`        | Apply pending migrations                   |
| `db:push`           | Push schema directly (dev only)            |
| `db:studio`         | Drizzle Studio (DB GUI)                    |
| `db:seed`           | Run seed script                            |

### Docker

```bash
docker compose up --build
# api  → http://localhost:3000
# docs → http://localhost:3000/docs
```

The `Dockerfile` is multi-stage: deps → build → prod-deps → runner. Runs as non-root `node`, uses `dumb-init` as PID 1, includes a `HEALTHCHECK` against `/health`.

### PM2

```bash
npm run build
pm2 start ecosystem.config.cjs
pm2 save
```

Cluster mode with `instances: 'max'`, memory cap, `kill_timeout` aligned with graceful shutdown.

### Production Checklist

- [ ] All secrets ≥ 32 chars, set out-of-band (vault / secret manager)
- [ ] `COOKIE_SECURE=true` and HTTPS termination in front
- [ ] `CORS_ORIGINS` locked to known domains
- [ ] `db:migrate` runs as a release step, **not** at app boot
- [ ] Log shipping configured
- [ ] Alerts on `/health` and 5xx rate
- [ ] Postgres backups + PITR
- [ ] Rotate JWT secrets via deploy; consider a `kid` claim for zero-downtime rotation

---

## 18. Developer Workflow (Day-to-Day)

```bash
# First time
npm install
cp .env.example .env       # fill in secrets
docker compose up -d postgres
npm run db:generate        # if schema changed
npm run db:migrate
npm run db:seed            # seeds admin@example.com / Admin@1234
npm run dev                # http://localhost:3000  ·  /docs

# While coding
npm run typecheck          # safety net
npm run lint:fix
npm test

# Before committing
# (Husky pre-commit runs lint-staged automatically)
```

---

## 19. Adding a New Feature — Step-by-Step

We'll add a `posts` module so it appears at `/api/v1/posts`.

### Step 1 — Schema (database)

`src/db/schema/posts.ts`:

```ts
import { relations } from 'drizzle-orm';
import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { baseColumns } from './_base.js';
import { users } from './users.js';

export const posts = pgTable(
  'posts',
  {
    ...baseColumns,
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
  },
  (t) => ({
    authorIdx: index('posts_author_id_idx').on(t.authorId),
  }),
);

export const postsRelations = relations(posts, ({ one }) => ({
  author: one(users, { fields: [posts.authorId], references: [users.id] }),
}));

export type PostRow = typeof posts.$inferSelect;
export type NewPostRow = typeof posts.$inferInsert;
```

Export it from `src/db/schema/index.ts`:

```ts
export * from './posts.js';
```

Then:

```bash
npm run db:generate
npm run db:migrate
```

### Step 2 — Module skeleton

```
src/modules/posts/
├── post.schema.ts
├── post.types.ts
├── post.permission.ts
├── post.mapper.ts
├── post.repository.ts
├── post.service.ts
├── post.controller.ts
├── post.route.ts
└── index.ts
```

### Step 3 — Zod schemas (`post.schema.ts`)

```ts
import { z } from 'zod';

export const postIdParamSchema = z.object({ id: z.string().uuid() });

export const createPostBodySchema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(10_000),
});

export const updatePostBodySchema = createPostBodySchema.partial();

export const postPublicSchema = z.object({
  id: z.string().uuid(),
  authorId: z.string().uuid(),
  title: z.string(),
  body: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const postResponseSchema = z.object({
  success: z.literal(true),
  data: postPublicSchema,
});

export type CreatePostInput = z.infer<typeof createPostBodySchema>;
export type UpdatePostInput = z.infer<typeof updatePostBodySchema>;
```

### Step 4 — Mapper

```ts
import type { PostRow } from '@db/schema/posts.js';
import type { z } from 'zod';
import type { postPublicSchema } from './post.schema.js';

export function toPostPublic(row: PostRow): z.infer<typeof postPublicSchema> {
  return {
    id: row.id,
    authorId: row.authorId,
    title: row.title,
    body: row.body,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
```

### Step 5 — Repository

```ts
import { BaseRepository } from '@db/base-repository.js';
import { posts } from '@db/schema/posts.js';

export class PostRepository extends BaseRepository<typeof posts> {
  constructor() {
    super(posts);
  }
}

export const postRepository = new PostRepository();
```

### Step 6 — Service

```ts
import { NotFoundError } from '@core/errors/index.js';
import { postRepository, type PostRepository } from './post.repository.js';
import type { CreatePostInput, UpdatePostInput } from './post.schema.js';

export class PostService {
  constructor(private readonly repo: PostRepository = postRepository) {}

  create(authorId: string, input: CreatePostInput) {
    return this.repo.create({ ...input, authorId });
  }

  async getById(id: string) {
    const post = await this.repo.findById(id);
    if (!post) throw new NotFoundError('Post');
    return post;
  }

  async update(id: string, input: UpdatePostInput) {
    const updated = await this.repo.update(id, input);
    if (!updated) throw new NotFoundError('Post');
    return updated;
  }

  async remove(id: string) {
    const ok = await this.repo.softDelete(id);
    if (!ok) throw new NotFoundError('Post');
  }
}

export const postService = new PostService();
```

### Step 7 — Controller

```ts
import type { FastifyReply, FastifyRequest } from 'fastify';
import { HTTP_STATUS } from '@core/constants/index.js';
import { successResponse } from '@core/utils/response.js';
import { toPostPublic } from './post.mapper.js';
import type { CreatePostInput, UpdatePostInput } from './post.schema.js';
import { postService } from './post.service.js';

export const postController = {
  async create(req: FastifyRequest<{ Body: CreatePostInput }>, reply: FastifyReply) {
    const post = await postService.create(req.user!.sub, req.body);
    await reply.code(HTTP_STATUS.CREATED).send(successResponse(toPostPublic(post)));
  },
  async getById(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const post = await postService.getById(req.params.id);
    await reply.send(successResponse(toPostPublic(post)));
  },
  async update(
    req: FastifyRequest<{ Params: { id: string }; Body: UpdatePostInput }>,
    reply: FastifyReply,
  ) {
    const post = await postService.update(req.params.id, req.body);
    await reply.send(successResponse(toPostPublic(post)));
  },
  async remove(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await postService.remove(req.params.id);
    await reply.code(HTTP_STATUS.NO_CONTENT).send();
  },
};
```

### Step 8 — Route

```ts
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { authenticate } from '@core/middleware/auth.js';
import { postController } from './post.controller.js';
import {
  createPostBodySchema,
  postIdParamSchema,
  postResponseSchema,
  updatePostBodySchema,
} from './post.schema.js';

export async function postRoutes(app: FastifyInstance) {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.post(
    '/',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Posts'],
        body: createPostBodySchema,
        response: { 201: postResponseSchema },
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
      },
    },
    postController.create,
  );

  r.get(
    '/:id',
    {
      schema: {
        tags: ['Posts'],
        params: postIdParamSchema,
        response: { 200: postResponseSchema },
      },
    },
    postController.getById,
  );

  r.patch(
    '/:id',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Posts'],
        params: postIdParamSchema,
        body: updatePostBodySchema,
        response: { 200: postResponseSchema },
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
      },
    },
    postController.update,
  );

  r.delete(
    '/:id',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Posts'],
        params: postIdParamSchema,
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
      },
    },
    postController.remove,
  );
}
```

### Step 9 — Register the route group

In `src/app.ts`:

```ts
import { postRoutes } from '@modules/posts/post.route.js';

// inside the versioned api block:
await api.register(postRoutes, { prefix: '/posts' });
```

### Step 10 — Test it

```bash
npm run dev
# open http://localhost:3000/docs → "Posts" tag is there
```

Add a unit test for the service and an integration test using `app.inject(...)`.

---

## 20. Common Use Cases & Recipes

### Protect a route by role

```ts
onRequest: [authenticate, requireRoles('admin')];
```

### Protect by permission

```ts
onRequest: [authenticate, requirePermissions('users:write')];
```

### Paginated list endpoint

```ts
import { paginatedResponse } from '@core/utils/response.js';

async list(req: FastifyRequest<{ Querystring: ListQuery }>, reply: FastifyReply) {
  const { items, total } = await service.list(req.query);
  await reply.send(paginatedResponse(items.map(toDto), req.query.page, req.query.pageSize, total));
}
```

### Multi-step write inside a transaction

```ts
import { withTransaction } from '@db/transaction.js';

await withTransaction(async (tx) => {
  const user = await userRepository.create(values, tx);
  await profileRepository.create({ userId: user.id }, tx);
  await auditRepository.create({ userId: user.id, action: 'created' }, tx);
});
```

### Throw a typed error

```ts
import { ConflictError, NotFoundError } from '@core/errors/index.js';

if (existing) throw new ConflictError('Email already in use');
if (!user) throw new NotFoundError('User');
```

### Read the authenticated user

```ts
// inside any handler with onRequest: [authenticate]
const userId = req.user!.sub;
const role = req.user!.role;
```

### Add a new env variable

1. Add to `.env.example`.
2. Add it to the Zod schema in `src/config/env.ts`.
3. Import `env.MY_NEW_VAR` wherever needed.

### Add a new background job

```ts
import { registerJob } from '@/jobs/index.js';

registerJob<{ userId: string }>('user.welcome-email', async (job) => {
  // send email
});
```

When you wire BullMQ later, the same `registerJob` API still works.

### Add a WebSocket channel

```ts
// src/websocket/index.ts
app.get('/ws/notifications', { websocket: true, onRequest: [authenticate] }, (conn, req) => {
  const userId = req.user!.sub;
  conn.socket.on('message', (raw) => {
    /* ... */
  });
});
```

### Add CSRF for cookie-based browser clients

Add `@fastify/csrf-protection` in `plugins/security.ts` after `@fastify/cookie` and expose a `/csrf-token` endpoint.

---

## 21. Scalability Roadmap

| Stage                      | What to do                                                               |
| -------------------------- | ------------------------------------------------------------------------ |
| Single instance            | This template, defaults are fine                                         |
| Horizontal scale (HTTP)    | Stateless API + DB-backed refresh tokens → add a load balancer           |
| Hot reads                  | Add Redis + `get-or-set` helper at the service boundary                  |
| Slow / unreliable work     | Move to BullMQ workers (welcome emails, webhooks, exports, reports)      |
| Cross-feature coupling     | Domain events emitted from services after the transaction commits        |
| Real-time across instances | Redis pub/sub (or NATS/Kafka) behind WebSocket handlers                  |
| DB scale                   | PgBouncer → read replicas → table partitioning → CQRS for hot aggregates |
| Multi-region               | Stateless API + regional Postgres + global cache; pin writes to primary  |

**Monolith first.** Split into services only when a sub-domain has independent scale, ownership, or deployment cadence.

---

## 22. Conventions & Best Practices

- **Imports use path aliases** (`@core/...`, `@modules/...`) — never deep `../../..`.
- **Files use kebab-case**, class names `PascalCase`, functions and variables `camelCase`, constants `SCREAMING_SNAKE_CASE`.
- **One default export per file → avoid.** Prefer named exports.
- **No `any`.** ESLint enforces this. Use `unknown` and narrow.
- **Controllers are thin.** If you find branching/business rules in a controller, move it to the service.
- **Services throw `AppError` subclasses.** Never set status codes from a service.
- **Repositories don't validate.** Validation belongs in the route (shape) and service (business rules).
- **Mappers exist for a reason.** Don't send raw rows to the client — `passwordHash` will leak someday otherwise.
- **One Zod schema per concern.** Reuse base schemas with `.pick()` / `.omit()` / `.extend()`.
- **Soft delete by default.** Use `hardDelete` only intentionally.
- **Transactions live in services**, not controllers or repositories.
- **Logs are structured.** Pass objects (`logger.info({ userId }, 'created user')`), not interpolated strings.
- **Never log secrets.** Add new sensitive keys to the Pino `redact` paths.
- **Migrations are append-only.** Don't edit committed migrations; write a new one.
- **Tests prefer integration over heavy mocking.** `app.inject(...)` is your friend.

---

## 23. Glossary

- **Layered architecture** — Code is organized by responsibility (route, controller, service, repository), each layer only knows the one below.
- **Feature-based / vertical slice** — Code is organized by business capability; each feature folder is self-contained.
- **Repository pattern** — A class that encapsulates data access, hiding the ORM from the rest of the code.
- **Service** — Orchestrates business rules, talks to repositories, owns transactions.
- **Controller** — Translates HTTP ↔ service calls. Thin by design.
- **DTO (Data Transfer Object)** — Shape sent over the wire. Produced by a mapper from a database row.
- **JWT** — JSON Web Token, a signed (not encrypted) payload used here for stateless auth.
- **Access token** — Short-lived JWT for authenticating individual requests.
- **Refresh token** — Long-lived credential used to obtain new access tokens.
- **Token rotation** — On every refresh, issue a new refresh token and revoke the old one.
- **Token reuse detection** — If a revoked refresh token is presented, assume theft and revoke the whole session family.
- **Soft delete** — Mark a row as deleted (`deletedAt`) instead of removing it; reads filter it out.
- **OpenAPI** — A spec describing your API. Generated here from Zod schemas.
- **Graceful shutdown** — On SIGINT/SIGTERM: stop accepting new requests, finish in-flight, close pools, exit.
- **Request ID** — A short identifier attached to every request, propagated to logs and responses for correlation.
- **Idempotent** — Performing the same operation twice has the same effect as once. Important for retries.

---

**End of guide.** Open `/docs` in your running app for the live OpenAPI reference, and treat this document as the contract for how this codebase is meant to evolve.
