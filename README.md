# Node Backend Template

Production-grade backend boilerplate built with **Node.js · TypeScript · Fastify · PostgreSQL · Drizzle · Zod · JWT**. Feature-based + layered architecture, ready for SaaS / enterprise workloads.

---

## Tech Stack

| Concern         | Choice                                      |
| --------------- | ------------------------------------------- |
| Runtime         | Node.js 20+                                 |
| Language        | TypeScript (strict)                         |
| HTTP            | Fastify 4                                   |
| Validation      | Zod (`fastify-type-provider-zod`)           |
| Database        | PostgreSQL 16                               |
| ORM             | Drizzle ORM + drizzle-kit                   |
| Auth            | JWT (access + rotating refresh) + HttpOnly  |
| Docs            | OpenAPI 3 (`@fastify/swagger` + Swagger UI) |
| Logging         | Pino (+ pino-pretty in dev)                 |
| Security        | Helmet, CORS, rate-limit, cookie signing    |
| Realtime        | `@fastify/websocket` scaffolding            |
| Testing         | Vitest                                      |
| Container       | Docker + Compose                            |
| Process manager | PM2 (`ecosystem.config.cjs`)                |
| CI              | GitHub Actions                              |
| DX              | ESLint, Prettier, Husky, lint-staged, tsx   |

---

## Project Structure

```
src/
├── config/                 # Env loading + typed config
├── core/                   # Cross-cutting building blocks
│   ├── constants/          # HTTP codes, error codes, roles
│   ├── errors/             # AppError + subclasses
│   ├── logger/             # Pino instance
│   ├── middleware/         # auth, error handler, request-id
│   ├── security/           # password hashing
│   ├── types/              # shared TS utility types
│   └── utils/              # response, pagination, try-catch
├── db/
│   ├── schema/             # Drizzle tables (feature-grouped)
│   ├── migrations/         # generated SQL
│   ├── seeds/              # seed scripts
│   ├── base-repository.ts  # generic CRUD + soft delete
│   ├── transaction.ts      # withTransaction helper
│   ├── client.ts           # pg pool + drizzle instance
│   └── drizzle.config.ts
├── modules/                # Feature modules (vertical slices)
│   ├── auth/               # register/login/refresh/logout/me
│   ├── users/              # CRUD example
│   └── health/             # liveness + readiness
├── plugins/                # Fastify plugins (security, swagger)
├── websocket/              # WS scaffolding
├── jobs/                   # Background job scaffolding
├── docs/                   # additional API docs / diagrams
├── app.ts                  # builds & wires the Fastify app
└── server.ts               # bootstraps & handles graceful shutdown
```

Each `modules/<feature>/` folder follows the **layered** convention:

```
<feature>.route.ts        # HTTP layer (Fastify routes + OpenAPI schema)
<feature>.controller.ts   # Thin: parse req → call service → format response
<feature>.service.ts      # Business logic, orchestration, transactions
<feature>.repository.ts   # Data access (extends BaseRepository)
<feature>.schema.ts       # Zod input/output schemas
<feature>.mapper.ts       # Row → DTO (no domain leakage to the wire)
<feature>.permission.ts   # Permission constants
<feature>.types.ts        # Internal feature types
index.ts                  # Barrel export
```

---

## Getting Started

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
# edit secrets

# 3. Start Postgres (one option)
docker compose up -d postgres

# 4. Migrate + seed
npm run db:generate     # generate SQL from schema changes (after edits)
npm run db:migrate      # apply migrations
npm run db:seed         # seed admin user

# 5. Run
npm run dev             # tsx watch
# → http://localhost:3000
# → docs at http://localhost:3000/docs
```

### NPM scripts

| Script              | Purpose                            |
| ------------------- | ---------------------------------- |
| `dev`               | Hot-reload dev server              |
| `build` / `start`   | Compile to `dist/` and run         |
| `typecheck`         | `tsc --noEmit`                     |
| `lint` / `lint:fix` | ESLint                             |
| `format`            | Prettier write                     |
| `test`              | Vitest                             |
| `db:generate`       | Generate migration SQL from schema |
| `db:migrate`        | Apply pending migrations           |
| `db:push`           | Push schema directly (dev only)    |
| `db:studio`         | Drizzle Studio                     |
| `db:seed`           | Run seed scripts                   |

---

## Auth Flow

1. `POST /api/v1/auth/register` or `/login` → sets HttpOnly `access_token` + `refresh_token` cookies AND returns tokens in body (for native/mobile clients).
2. Access token is a short-lived JWT (default 15 min).
3. Refresh tokens are JWTs whose **hash** is stored in `refresh_tokens` with `expiresAt`, `revokedAt`, and `replacedById` columns.
4. `POST /api/v1/auth/refresh` rotates: the presented refresh token must be active and matched by hash. On success a new pair is issued and the old token is revoked + linked via `replacedById`. **Token reuse** (a hash that doesn't match any active record) revokes the entire user's session family.
5. `POST /api/v1/auth/logout` revokes the current refresh token and clears cookies.
6. `authenticate` middleware accepts either `Authorization: Bearer <jwt>` or the cookie.
7. `requireRoles('admin')` / `requirePermissions('users:write')` for RBAC + per-permission guards.

---

## Standardized API Responses

```jsonc
// success
{ "success": true, "data": { /* ... */ } }

// success + meta (e.g. pagination)
{ "success": true, "data": [ /* ... */ ], "meta": { "page": 1, "pageSize": 20, "total": 42, ... } }

// error
{ "success": false, "code": "VALIDATION_ERROR", "message": "Validation failed", "errors": { /* zod flatten */ }, "requestId": "..." }
```

Use `successResponse()`, `paginatedResponse()`, and `errorResponse()` from `src/core/utils/response.ts`.

---

## Security Defaults

| Measure                       | Where                               | Notes                                                 |
| ----------------------------- | ----------------------------------- | ----------------------------------------------------- |
| Helmet                        | `plugins/security.ts`               | Sets security headers (CSP off in dev for Swagger UI) |
| CORS                          | `plugins/security.ts`               | Origin allow-list from `CORS_ORIGINS`                 |
| Rate limit                    | `plugins/security.ts`               | Per-IP via `@fastify/rate-limit`                      |
| Signed HttpOnly cookies       | `@fastify/cookie`                   | `secure` toggled by env; `sameSite=lax` default       |
| Password hashing              | `core/security/password.ts`         | bcrypt with configurable rounds                       |
| JWT                           | `auth.service.ts`                   | Separate access + refresh secrets                     |
| Refresh-token theft detection | `auth.service.ts`                   | Reuse triggers `revokeAllForUser`                     |
| Body size limit               | `app.ts` (`bodyLimit`)              | 1 MiB default                                         |
| Input sanitization            | Zod + AJV `removeAdditional: 'all'` | Unknown fields stripped                               |
| Redacted logs                 | `core/logger/logger.ts`             | `authorization`, `cookie`, `password`, `token`        |
| CSRF                          | App-level                           | Cookie-based auth → enable CSRF tokens on browser     |
|                               |                                     | clients (mobile/native using `Bearer` are exempt).    |

---

## Database Conventions

- All tables include `id (uuid)`, `created_at`, `updated_at` (auto-touch), and `deleted_at` from `baseColumns` in `db/schema/_base.ts`.
- Soft delete is implemented in `BaseRepository` (`softDelete` + automatic `IS NULL` filter on reads).
- Transactions: wrap with `withTransaction((tx) => repo.method(..., tx))`.
- Pagination: use `paginationQuerySchema` + `toPaginationParams` from `core/utils/pagination.ts`.

---

## Realtime / WebSockets

`src/websocket/index.ts` registers `@fastify/websocket` with a sample `/ws/echo`. For multi-instance deployments add Redis pub/sub (or NATS) so events fan out across workers.

---

## Jobs / Background Work

`src/jobs/index.ts` is intentionally minimal. Recommended adoption paths:

- **BullMQ** + Redis for general queues.
- **pg-boss** for Postgres-backed queues (no extra infra).
- Run workers as a separate entrypoint (e.g. `dist/worker.js`) and scale them independently.

---

## Why These Patterns

- **Repository pattern** isolates ORM specifics from business logic — services don't import Drizzle. This makes services trivial to unit-test with an in-memory or stub repo and lets you swap the ORM with a contained change.
- **Service layer** owns business rules, transactions, and cross-aggregate orchestration. Controllers don't.
- **Thin controllers** keep transport concerns (status codes, headers, cookies) separate from logic and make it easy to expose the same service over HTTP, a job, or a CLI.
- **Validation outside controllers** (Zod schemas registered via the type provider) gives you type inference end-to-end and ensures invalid input never enters the service layer.
- **DTO mapping** prevents accidental leakage of internal columns (e.g. `passwordHash`) and lets you evolve the persistence schema without breaking the API contract.
- **OpenAPI from Zod schemas** keeps docs in sync with reality automatically — there is no separate spec to drift.
- **Request context (`requestId`)** is propagated to every log line and to error responses, giving you end-to-end traceability.
- **Centralized error handling** converts every thrown error (zod, AppError, Postgres, unknown) into the same envelope and the right HTTP code, so endpoints don't have to.
- **Transactions** keep multi-write operations atomic; the `withTransaction` helper supports nesting by re-using an existing tx.

---

## Scalability Notes

- **Monolith first.** Split into services only when a sub-domain has independent scale, ownership, or deployment cadence.
- **Stateless API.** Sessions live in JWT + DB-backed refresh tokens — horizontal scale just works.
- **Caching.** Add Redis with a simple `get-or-set` helper at the service boundary; invalidate on writes. Cache hot reads (config, user profile, permissions).
- **Queues.** Move slow / unreliable work (emails, webhooks, exports) off the request path.
- **Event-driven.** Use domain events (e.g. emitted from services, dispatched after `withTransaction` commits) for cross-feature coupling.
- **DB scale path.** Connection pooling (PgBouncer) → read replicas → partitioning → CQRS for true hotspots.

---

## Deployment

**Docker**

```bash
docker compose up --build
```

**PM2**

```bash
npm run build
pm2 start ecosystem.config.cjs
pm2 save
```

**Production checklist**

- [ ] All secrets ≥ 32 chars; never commit `.env`
- [ ] `COOKIE_SECURE=true` and serve over HTTPS
- [ ] Lock `CORS_ORIGINS` to known domains
- [ ] Run `db:migrate` as a release step (not at boot)
- [ ] Set up log shipping (Loki / Datadog / CloudWatch)
- [ ] Configure alerting on the `/health` endpoint
- [ ] Enable Postgres backups + PITR

---

## License

MIT
