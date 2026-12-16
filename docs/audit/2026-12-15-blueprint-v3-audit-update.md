# Audit update against blueprint v3.0

- **Date:** 15 December 2026. **Branch:** `m1/secure-foundation` at `722b241`.
- **Scope:** what changed since `2026-12-10-engineering-audit-and-roadmap.md`, and what v3.0 asks for that the code does not have. The earlier audit still stands for the architecture map, the Gemini inventory (§8, §9) and the provider checks (§13).
- **Method:** read the code, schema, types and configuration. No providers were called and no web pages were checked, so provider facts are as of 10 December.
- **Not checked:** the parked commit `14b61d8` beyond its outline, and production behaviour (nothing is deployed).

Status words follow v3.0: Planned, Partially Implemented, Implemented, Tested, Operational, Unavailable. **Nothing is Operational.** "Demo" means stored and clickable, but simulated.

## 1. Closed since the first audit

| 10 December finding | Now | Evidence |
|---|---|---|
| No sign-in or access control | Tested | `server/auth/`, `server/access/policy.ts` (default deny) |
| Every project sent to everyone | Tested | `server/access/scopeSnapshot.ts`, `tests/api/auth-and-isolation.test.ts`, `tests/e2e/` |
| Data lost on restart | Tested | `workspace_record` table, `server/persistence/` |
| Audit actor hard-coded | Tested | `audit_event`, append-only |
| No input validation | Tested | `server/contracts/apiRequests.ts`, `server/access/validation.ts` |
| No tests or CI | Tested | `.github/workflows/ci.yml`: type-check, tests, build, migrations, browser tests |

## 2. Stage 1 (secure platform foundation): what is left

v3.0 wants four proofs before Stage 1 closes: secure login, isolation tests, project creation and audit events, which exist, plus **file upload with metadata** and a **verified restore**, which do not.

| Gap | Evidence |
|---|---|
| No file upload or storage | No upload route or storage library. The Brain file picker reads text files in the browser (first 8,000 characters); other files send only a name and size (`BrainCentre.tsx`, `handleFileAttach`). |
| No backup or tested restore | No backup script or runbook. |
| No separate environments | No staging or deployment configuration. Secrets come from environment variables. |
| Asset records lack v3.0 fields | `AssetRecord` has no checksum, byte size, provider, model, prompt version, rights state or approval. `storageKey` points at nothing real. |
| One workspace only | Tables carry `workspace_id`, but there is no organisation above it. Waits on the tenant decision (ADR 0007). |

## 3. Later-stage gaps

| v3.0 requirement | State | Evidence |
|---|---|---|
| Durable jobs (Stage 2) | Planned | `TaskJob` has an idempotency key and retry counts, but no worker, dependencies, timeout or checkpoints. No queue library is installed. |
| Cost reservation and reconciliation (Stage 2) | Demo | `CostLedgerEntry` statuses are all `*_demo`. Reservations are added up, but nothing refuses one over the cap. |
| Project budget of $0 (ADR 0004 default) | Defect | `server/routes/api.ts:120` turns a $0 budget into $500, and `server/store.ts:179` raises any cap below $50 to $50. No money can be spent today, but fix it before Stage 2. |
| Provider adapters (Stage 2) | Unavailable | Every video, voice and map provider is a mock seed record. Only the script reasoning models have real code. |
| Model IDs as configuration (ADR 0004) | Partially Implemented | OpenAI, Anthropic and custom models use environment variables. The Gemini ID is hard-coded in `geminiService.ts` (4 places) and `api.ts` (3 labels). |
| Approval tied to an exact version (Stage 3) | Planned | `ApprovalInboxItem` links to an entity, not a version, so an approval does not go stale when the content changes. |
| Script versions (Stage 3) | Planned | See the status register. |
| Scenes, shots and takes with stable IDs (Stage 3) | Planned | There is a Shot List tab, but no shot or take record in the data model. |
| Shared character identity (Stage 3) | Partially Implemented (Demo) | `CharacterOrSpeaker` belongs to one project. v3.0 wants one identity that can be reused on purpose across projects. |
| Rights states (Stage 3) | Partially Implemented (Demo) | Green, Amber and Red exist. Expired/Revoked does not. |
| Core Brain lifecycle (Stage 4) | Partially Implemented (Demo) | Submit, propose, approve and distribute exist. No real test lab, retrieval or file ingestion. |
| Music Entertainment (Stage 5) | Planned | No code. |
| Canva Pro and CapCut Pro handoff (Stage 3) | Planned | No code. Start with an edit package to download. |

## 4. Division status

| No. | Division | Status in code |
|---|---|---|
| 01 | Full Media Production Studio | Partially Implemented (Demo). Scripting is the most complete part. |
| 02 | AI Production Departments | Planned. Task records only; no agent contracts. |
| 03 | Title and scope unconfirmed | Not assessed. Waits for the Owner. |
| 04 | Clipping Studio | Partially Implemented. Transcript text only, no media. |
| 05 | Social Distribution & Growth | Partially Implemented (Demo). Campaign screen only. |
| 06 | Monetisation & Business Intelligence | Planned |
| 07 | Audience Psychology & Content Intelligence | Planned |
| 08 | Research & Fact-Checking | Partially Implemented (Demo). Source and claim records. |
| 09 | Ideation & Trend Discovery | Partially Implemented. Script ideas only. |
| 10 | Orchestration & Project Management | Partially Implemented (Demo). Projects are real; jobs are simulated. |
| 11 | Asset, Character & Voice Registry | Partially Implemented (Demo) |
| 12 | Provider Platform | Partially Implemented (Demo). Registry of mocks. |
| 13 | Security & Governance | Implemented for sign-in, roles, isolation and audit |
| 14 | Infrastructure & Storage | Partially Implemented. Database yes; files, backups and hosting no. |
| 15 | User Experience & Dashboard | Implemented |
| 16 | Distribution & Release | Planned |
| 17 | Rights Management | Partially Implemented (Demo) |
| 18 to 23 | CRM, Marketing, Commerce, Ad-tech, Affiliate, Academy | Planned |
| 24, 25 | Paused | Do not build |
| 26 | Global Intelligence, scope unconfirmed | Not assessed. Waits for the Owner. |
| 27 | Proprietary AI R&D | Deferred |
| 28 | Community | Planned |
| 29 | System Intelligence | Planned |
| 30 | Global Command | Planned. The Command Centre covers one workspace. |
| 31 | Cyber Defence | Partially Implemented. Access control, rate limits and security headers; no monitoring or incident process. |
| None yet | Music Entertainment | Planned |

## 5. Gemini scripting

Preserved. The five golden fixtures in `tests/fixtures/scripting/` run in CI. v3.0 adds no change here and repeats the rule: extend, never replace.

## 6. Recommended next slice

**Project file upload**, the largest Stage 1 gap and something Stages 2, 3 and 4 all need: one route, files on local disk behind a small storage interface, checksum and size recorded, versions never overwritten, and project isolation tested. It needs no cloud account and costs $0. Backup with a tested restore follows, because it must cover files as well as the database.
