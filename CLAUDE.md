# CLAUDE.md — AIPOS STUDIOS Engineering Summary

This repository contains the initial navigable full-stack prototype of **AIPOS STUDIOS (Autonomous Intelligent Production Operating System)** generated from `docs/MASTER_BUILD_PROMPT.md`.

## Operating Rules for Engineering Sessions

1. **Read First**: Inspect `README.md`, `docs/MASTER_BUILD_PROMPT.md`, `src/types/aipos.ts`, `server.ts`, and `server/routes/api.ts` before modifying code.
2. **Non-Negotiable Boundaries**:
   - Never expose API keys or secrets in client bundles or logs. Keep `GEMINI_API_KEY` strictly on the server.
   - Maintain one authoritative data model and project isolation (`iso://<division>/<project>`).
   - Never claim an external provider (Google Flow, VideoGrid.ai, Kling AI, HunyuanVideo.org, Fish Audio, ElevenLabs, Google Maps broadcast) is live until authentication, commercial terms, failure handling, and acceptance tests are verified.
   - Never fabricate documentary quotes, archival footage, statistics, reactions, or guaranteed virality/revenue claims.
   - Preserve explicit human approval gates for spend beyond limits, provider enablement, rights-risk acceptance, global Brain policy promotion, irreversible deletion, and external publishing.
3. **Current State**:
   - Runtime: React 19 + Vite + Tailwind CSS v4 + Express (`tsx server.ts` on port `3000`).
   - Persistence: Server-side in-memory DEMO store (`server/store.ts`) hydrated from `server/seedData.ts`.
   - Next Engineering Step: Run read-only discovery & architecture plan (Part C of `docs/MASTER_BUILD_PROMPT.md`) before implementing persistent DB migrations (M1+).
