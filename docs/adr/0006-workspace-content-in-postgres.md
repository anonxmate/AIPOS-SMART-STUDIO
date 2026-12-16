# ADR 0006 — Workspace content stored in Postgres as records

- **Status:** Accepted (M1 Secure Foundation, 10 Dec 2026; within approved default D3)

## Context

Every screen read and wrote a server-side in-memory store (`server/store.ts`). A restart lost all work. The M1 exit criterion is that existing screens load from Postgres without changing what they show.

## Decision

1. Workspace content is stored in one additive table, `workspace_record` (migration `0003`): one row per record, keyed by workspace, collection (the snapshot list name) and record id, with `position` for list order, `project_id` for project-owned records, and the record as `jsonb`.
2. On start the server loads the workspace from that table. An empty database is seeded once with the DEMO content.
3. The server keeps a working copy in memory for reads. After each write request, the changed records are saved in one transaction **before** the response is sent. If saving fails, the working copy is reloaded from the database and the caller gets a 500; nothing is shown that was not stored. Write requests run one at a time so that undoing a failed save never discards another request's change; reads are not held up. A long write (an AI script call) delays other writes until it finishes.
4. Audit entries shown on screen are read from the append-only `audit_event` table. A DEMO reset keeps the audit trail.
5. Computed values (provider configuration, queue depth) are not stored.

## Consequences

- Work survives restarts; screens and API responses are unchanged.
- Exactly one server process may use a database. Running several needs shared reads or row-level writes, planned with the job queue (M2).
- Records are still JSON documents. Typed tables per domain (scripts, versions, clips, ledger) replace collections one at a time as each feature is rebuilt, starting with immutable script versions (ADR 0005).
