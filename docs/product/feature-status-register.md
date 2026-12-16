# Feature status register

Taxonomy (blueprint §2.2): **Implemented**, **Tested**, **Partially Implemented**, **Planned**, **Unavailable**. "Demo" means the behaviour is prototype logic (stored, but simulated rather than real production work). Update this file in the same change that alters a status, with the test command that proves it.

Baseline: tag `prototype-baseline-v0` (commit `93a9e46`). Evidence: `docs/audit/2026-12-10-engineering-audit-and-roadmap.md`.

| Area | Feature | Status | Evidence / test |
|---|---|---|---|
| Platform | Persistence | Tested | All workspace content (projects, plans, scripts, clips, Brain, trailers, campaigns, tasks, approvals and so on) is stored in PostgreSQL/PGlite table `workspace_record` and loaded at start; every change is saved before the request is answered, and a failed save is rolled back (ADR 0006). Audit entries come from `audit_event`. One server process per database until M2. `tests/api/workspace-persistence.test.ts` |
| Platform | API request validation | Tested | Zod contract for every write route; a write without a contract is refused (`server/contracts/apiRequests.ts`, `server/access/validation.ts`). `tests/api/request-validation.test.ts` |
| Platform | Authentication and sessions | Tested | Better Auth email/password, HTTP-only cookies, no public sign-up, first-run Owner setup. `npm test` → `tests/api/auth-and-isolation.test.ts` |
| Platform | MFA for Owner | Tested | Authenticator app (TOTP) plus one-time backup codes via the Better Auth two-factor plugin. The Owner can reach nothing but setup until enrolled; MFA cannot be turned off, read back or regenerated over HTTP for the Owner; no remember-this-device. `tests/api/mfa-and-members.test.ts`. Setup, accepted and rejected codes and blocked changes are audited. Lost-authenticator recovery is an audited operator command, not an HTTP endpoint (`npm run auth:reset-mfa`, `docs/operations/mfa-recovery.md`, `tests/api/mfa-recovery.test.ts`). After a reset, linking a new authenticator also needs a one-time re-enrolment code from the operator (24 h, 5 tries, hash only, audited) and every role must re-enrol first (`tests/api/mfa-reenrolment.test.ts`). First-time Owner enrolment stays protected by loopback-only or setup-token Owner creation |
| Platform | Invite users / manage roles in the UI | Tested | People & Access screen (Owner only): one-time invitation links (7 days, hash stored), role and project changes, removal ends sessions, removed members restored directly; all audited. No email delivery: the Owner shares the link. `tests/api/mfa-and-members.test.ts` |
| Platform | RBAC and project isolation | Tested | Server-side policy table with default deny (`server/access/policy.ts`); per-user snapshot scoping. `tests/api/auth-and-isolation.test.ts` |
| Platform | Audit log with real actor | Tested | Signed-in user recorded; append-only `audit_event` table (trigger blocks update/delete) |
| Platform | Screen and project addresses (deep links, back/forward) | Tested | `/`, `/<screen-id>`, `/projects/<id>`; unknown addresses go to the Command Centre; a project the user cannot see shows "Project not available". Access is still decided by the server. `tests/client/app-route.test.ts`; checked in the browser |
| Platform | Browser tests (sign-in, two-step, invitations, isolation) | Tested | 12 Playwright tests in Chromium against a throwaway server with an in-memory database: Owner setup with forced two-step enrolment, wrong password and code refused, sign-out, deep links, invitation acceptance, an Editor limited to one project in the UI and API, single-use invitation links, sign-in rate limit. `npm run test:e2e` (`tests/e2e/`). Chromium only; not yet in CI |
| Platform | Scoped read endpoints (`GET /api/collections/:name[?projectId=]`) | Partially Implemented | One list at a time, cut from the same scoping function as `/api/workspace`; another project's id answers 404, the same as a missing one. Server and typed client function are Tested (`tests/api/collections-api.test.ts`); the project page now loads only its own records from `GET /api/projects/:id`, which is cut from the same scoped snapshot and reloads after each change (`tests/api/collections-api.test.ts`, browser test checks the request and that it carries no other project). Several lists in one request: `GET /api/collections?names=a,b` (Tested). Every other screen now declares the lists it reads (`*_LISTS` in each screen file; its props are typed to exactly those, and the app hands it only those), but the app still loads them through `/api/workspace`, which stays as the compatibility endpoint, while writes now answer with only the parts of the caller's scoped view they changed, plus a workspace version: the browser merges a reply only when it was built on the version it holds, and otherwise reloads the full view, so changes made elsewhere are never missed (`tests/api/write-changes.test.ts`; browser test: a change from another tab shows up after the next change on the page). Known cost: each write compares the caller's whole scoped view before and after (fine at DEMO size; per-record versions are the later fix). Next: the shell and screens load through the scoped endpoints |
| Platform | 3D stage loaded on demand | Implemented | Three.js and the stage load only on the Command Centre: first load 213 KB gzipped instead of 368 KB. Checked with `vite build` |
| Platform | Durable jobs, workers, scheduler | Planned | — |
| Platform | Uploads, object storage, media pipeline | Planned | — |
| Platform | Cost ledger (reserve/settle/release) | Partially Implemented (Demo) | Reserve only, formula estimates |
| Scripting | AI script package generation (Gemini/Anthropic/OpenAI/custom) | Tested (Gemini path, mocked) | `tests/scripting/golden-fixtures.test.ts`; Anthropic/OpenAI paths untested |
| Scripting | Demo story engine (offline) | Tested | Golden fixtures for all five verticals |
| Scripting | Viral readiness check | Implemented (Demo) — heuristic | ADR 0005 |
| Scripting | Fine-tune | Implemented (Demo) — string edits, overwrites | ADR 0005 |
| Scripting | Version history, compare, export, screenplay editor, character bible | Planned | — |
| Scripting | Director Takeover handoff | Partially Implemented (Demo) | Two task records only |
| Brain | Knowledge extraction from pasted text | Implemented | No tests yet |
| Brain | Proposal review and library | Implemented (Demo) | — |
| Brain | Retrieval (embeddings, search) | Planned | — |
| Learning | Course ingestion, discovery, Skill Foundry, Evaluation Lab, 24/7 cycles | Planned | — |
| Clipping | Transcript analysis to candidates | Implemented | Text only, no media |
| Clipping | Media upload, transcription, clip export | Planned | — |
| SITE / Campaign | Moments, spoiler ceiling, lifecycle, campaign items | Implemented (Demo) | No media, no export |
| Providers | Google video, VideoGrid.ai, Kling, Hunyuan, Fish Audio, ElevenLabs, Maps | Unavailable (mock adapters) | ADR 0004 |
| Publishing | External publishing | Planned | Always Owner-approved |
| Brain / Content | Content & SEO studio, course ingestion and auto-learner from the old prototype (`14b61d8`) | Planned (parked) | Kept on branch `parked/brain-playbooks-content-seo`, not in this code. Built before sign-in and isolation: its routes and lists need access policy, validation, scoping, storage and tests, and its learning cycle and web fetching need to follow ADR decisions. Port by cherry-pick; git counts it as already merged |
