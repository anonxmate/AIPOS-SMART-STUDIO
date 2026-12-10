# Feature status register

Taxonomy (blueprint §2.2): **Implemented**, **Tested**, **Partially Implemented**, **Planned**, **Unavailable**. "Demo" means the behaviour exists only in the in-memory prototype store. Update this file in the same change that alters a status, with the test command that proves it.

Baseline: tag `prototype-baseline-v0` (commit `93a9e46`). Evidence: `docs/audit/2026-12-10-engineering-audit-and-roadmap.md`.

| Area | Feature | Status | Evidence / test |
|---|---|---|---|
| Platform | Persistence | Planned | In-memory only (`server/store.ts`) |
| Platform | Authentication, sessions, MFA | Planned | ADR 0002 |
| Platform | RBAC and project isolation | Planned | Isolation is visual only today |
| Platform | Audit log with real actor | Partially Implemented | Actor hard-coded |
| Platform | Durable jobs, workers, scheduler | Planned | — |
| Platform | Uploads, object storage, media pipeline | Planned | — |
| Platform | Cost ledger (reserve/settle/release) | Partially Implemented (Demo) | Reserve only, formula estimates |
| Scripting | AI script package generation (Gemini/Anthropic/OpenAI/custom) | Implemented | No tests yet |
| Scripting | Demo story engine (offline) | Implemented | No tests yet |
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
