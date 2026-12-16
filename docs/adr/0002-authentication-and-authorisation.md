# ADR 0002 — Authentication and authorisation

- **Status:** Accepted (Product Owner default D1, 10 Dec 2026)

## Decision

- **Authentication:** self-hosted **Better Auth** on the AIPOS PostgreSQL database. Server-side sessions in HTTP-only, `Secure`, `SameSite=Lax` cookies. Email + password and passkeys at first; optional Google sign-in later. **MFA required for the Owner / Super Admin role.**
- **Authorisation:** role-based access with the seven existing roles from `seedData.ts`, plus **workspace membership** and **project membership**. Every request is checked on the server; a project ID supplied by the client is never proof of access.
- **Scoping:** every project-scoped query filters by the caller's permitted projects in the data-access layer. Knowledge retrieval filters by scope (global, division, project, owner, experimental).
- **Audit:** append-only `audit_event` table; the actor comes from the session or the service identity, never from a hard-coded name.
- **Defaults (D9):** the first workspace has a single Owner account. More users are invited later.

## Consequences

- `GET /api/workspace` (which returns every project) is replaced by scoped endpoints. A temporary compatibility endpoint returns only the caller's permitted data until every screen is migrated.
- Agents and workers act through service identities with least privilege and cannot approve their own work.
