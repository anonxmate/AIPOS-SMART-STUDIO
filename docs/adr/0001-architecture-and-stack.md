# ADR 0001 — Modular monolith on the existing stack

- **Status:** Accepted (Product Owner, 10 Dec 2026 — "Approve, use defaults")
- **Context:** The prototype uses React 19 + Vite + Tailwind v4 on the client and Express + TypeScript (run with `tsx`) on the server. All data lives in memory (`server/store.ts`). See `docs/audit/2026-12-10-engineering-audit-and-roadmap.md` §3, §14.

## Decision

1. Keep React, Vite, Tailwind, Express and TypeScript. Do not rewrite the UI.
2. Build a **modular monolith**: one codebase, domain modules under `server/modules/<domain>/`, one API process and one or more worker processes from the same code.
3. Persistence: **PostgreSQL 16+**, accessed through **Drizzle ORM** with SQL migrations from `drizzle-kit`.
4. Retrieval for the Brain: **pgvector** plus PostgreSQL full-text search in the same database.
5. Durable jobs and schedules: **pg-boss** (Postgres-backed queue) until measured load justifies anything else.
6. Media processing: **FFmpeg** in worker processes.
7. Validation: **Zod** schemas at every API and model-output boundary.
8. Tests: **Vitest** (unit and integration) and **Playwright** (end-to-end).

## Local development without installed services

This machine has no Docker or PostgreSQL. Local development and automated tests use **PGlite** (PostgreSQL compiled to WebAssembly, in-process, with the `vector` extension). Production uses a real PostgreSQL server (ADR 0003). Drizzle supports both drivers, so the schema and queries are identical. Anything PGlite cannot do (for example pg-boss's multi-process locking) is tested against a real PostgreSQL in CI.

## Consequences

- Existing `/api/*` contracts stay stable while each domain moves from memory to the database.
- One database to back up, secure and scope; row-level filters apply to knowledge retrieval as well as business data.
