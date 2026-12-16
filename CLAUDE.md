# CLAUDE.md — AIPOS STUDIOS Engineering Summary

This repository contains the initial navigable full-stack prototype of **AIPOS STUDIOS (Autonomous Intelligent Production Operating System)** generated from `docs/MASTER_BUILD_PROMPT.md`.

## Operating Rules for Engineering Sessions

1. **Read First**: Blueprint v3.0 (`docs/specs/`, adopted by `docs/adr/0007-adopt-blueprint-v3.md`) is the master reference and wins over v1.x. Inspect `README.md`, `docs/product/roadmap.md`, `src/types/aipos.ts`, `server.ts`, and `server/routes/api.ts` before modifying code.
2. **Non-Negotiable Boundaries**:
   - Never expose API keys or secrets in client bundles or logs. Keep `GEMINI_API_KEY` strictly on the server.
   - Maintain one authoritative data model and project isolation (`iso://<division>/<project>`).
   - Never claim an external provider (Google Flow, VidoGrid.ai, Kling AI, HunyuanVideo.org, Fish Audio, ElevenLabs, Google Maps broadcast) is live until authentication, commercial terms, failure handling, and acceptance tests are verified.
   - Never fabricate documentary quotes, archival footage, statistics, reactions, or guaranteed virality/revenue claims.
   - Preserve explicit human approval gates for spend beyond limits, provider enablement, rights-risk acceptance, global Brain policy promotion, irreversible deletion, and external publishing.
3. **Current State**:
   - Runtime: React 19 + Vite + Tailwind CSS v4 + Express (`tsx server.ts` on port `3000`).
   - Persistence: PostgreSQL (PGlite locally), table `workspace_record`, loaded into `server/store.ts` and saved before each write is answered. First start seeds DEMO data from `server/seedData.ts`.
   - M0 audit complete and approved: `docs/audit/2026-12-10-engineering-audit-and-roadmap.md`, updated for v3.0 in `docs/audit/2026-12-15-blueprint-v3-audit-update.md`. Decisions: `docs/adr/`. Status: `docs/product/feature-status-register.md`.
   - Active stage: **v3.0 Stage 1, Secure platform foundation** (`docs/product/roadmap.md`). M1 is merged to `main`.
   - Open Owner decisions, never to be guessed: tenant model, and the first episode's topic and spending limit. Division 03 is Music Entertainment, 26 is part of the Core Brain, and hosting while testing is Vercel and Supabase, with Cloudflare R2, Neon and Redis required later, so add no Supabase-only features (`docs/adr/0008-owner-decisions-after-v3.md`). Divisions 24, 25 and 27 are not to be built. Baseline tag: `prototype-baseline-v0`.

## Engineering Rules (Blueprint v1.2 §21)

- Read the audit, ADRs and active milestone before changing code.
- Git is the source of truth; no uncoordinated same-branch edits. Never re-import a Google AI Studio export over `main`.
- Preserve Gemini scripting; golden fixtures in `tests/fixtures/scripting/` must keep passing.
- Modular monolith + workers unless an approved ADR says otherwise.
- Enforce project isolation server-side on every data access.
- Never expose secrets in client code, prompts, Git, logs or local storage.
- No paid providers, external publishing, destructive migrations or production deploy without Owner approval (ADR 0004 budgets default to $0).
- Use adapters; verify official APIs, terms, quota, price and region. Model IDs are configuration.
- Long media work is asynchronous, idempotent, bounded and auditable.
- Approved versions are immutable; never overwrite the only copy.
- Record exact test commands and results; never claim unrun tests passed.
- Distinguish Implemented, Tested, Partially Implemented, Planned and Unavailable.
- Agents cannot self-approve high-impact actions or expand permissions.

## Continuous Learning System Rules (Blueprint v1.3 §14)

1. The Continuous Learning & Intelligence System is a first-class platform division and shared Core Brain capability, not a chatbot, uploader or static vector store.
2. Design for 24/7 discovery and learning with durable schedulers and event-driven workflows, subject to connectivity, approved sources, terms, permissions, budgets and Owner controls.
3. Owner-fed courses are structured curricula: extract lessons, concepts, procedures, exercises and assessments with full provenance, and turn useful material into testable skill proposals.
4. AIPOS improves its own playbooks, workflows, prompts, retrieval, adapters and tool use, proven by evaluations and regression tests.
5. Tool intelligence monitors official documentation and tests supported capabilities. Never claim to modify third-party model weights or tools unless the provider genuinely supports it.
6. Separate knowledge, skills, preferences and policy. Learning content cannot override rules, security, permissions, rights, budget ceilings or Owner approval.
7. Preserve isolation, provenance, version history, rollback, auditability and source rights. Treat all external content as untrusted input.
8. No silent critical changes: shadow tests, benchmarks, impact reports and explicit approval for material changes.
9. No uncontrolled scraping or unbounded background model calls: allowlists, rate limits, quotas, cost caps, backoff and emergency pause.
10. Report what was learned, from which sources, what changed, what was tested, measured impact, cost, remaining uncertainty and who approved distribution.

## Commands

- Install: `npm ci`
- Dev server: `npm run dev` (port 3000)
- Type-check: `npm run lint`
- Tests: `npm test`
- Build: `npm run build`
- Vercel build, deploys nothing: `npm run build:vercel` (`docs/operations/test-deployment.md`)
- Backup: `npm run backup` (stop the app first; `docs/operations/backup-and-restore.md`)
