# Feature status register

Taxonomy (blueprint §2.2): **Implemented**, **Tested**, **Partially Implemented**, **Planned**, **Unavailable**. "Demo" means the behaviour exists only in the in-memory prototype store. Update this file in the same change that alters a status, with the test command that proves it.

Baseline: tag `prototype-baseline-v0` (commit `93a9e46`). Evidence: `docs/audit/2026-12-10-engineering-audit-and-roadmap.md`.

| Area | Feature | Status | Evidence / test |
|---|---|---|---|
| Platform | Persistence | Partially Implemented | Users, sessions, workspace, project registry, memberships and audit in PostgreSQL/PGlite (`server/db/`). Production content still in memory (`server/store.ts`). |
| Platform | Authentication and sessions | Tested | Better Auth email/password, HTTP-only cookies, no public sign-up, first-run Owner setup. `npm test` → `tests/api/auth-and-isolation.test.ts` |
| Platform | MFA for Owner | Tested | Authenticator app (TOTP) plus one-time backup codes via the Better Auth two-factor plugin. The Owner can reach nothing but setup until enrolled; MFA cannot be turned off, read back or regenerated over HTTP for the Owner; no remember-this-device. `tests/api/mfa-and-members.test.ts`. Open: no MFA recovery procedure yet; the first-enrolment window is password-only; MFA events are not yet audited |
| Platform | Invite users / manage roles in the UI | Tested | People & Access screen (Owner only): one-time invitation links (7 days, hash stored), role and project changes, removal ends sessions, removed members restored directly; all audited. No email delivery: the Owner shares the link. `tests/api/mfa-and-members.test.ts` |
| Platform | RBAC and project isolation | Tested | Server-side policy table with default deny (`server/access/policy.ts`); per-user snapshot scoping. `tests/api/auth-and-isolation.test.ts` |
| Platform | Audit log with real actor | Tested | Signed-in user recorded; append-only `audit_event` table (trigger blocks update/delete) |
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
