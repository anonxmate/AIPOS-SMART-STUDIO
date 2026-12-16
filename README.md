# AIPOS STUDIOS — Autonomous Intelligent Production Operating System

> **Guiding Philosophy:** AI is the tool. Creativity is the vision. Excellence is the standard.

This repository contains the navigable full-stack prototype for **AIPOS STUDIOS** aligned with **Build Blueprint v1.2**, spanning its three pillars and shared operating foundation:
1. **Full Media Production Studio** (`Movies`, `Documentaries`, `Cartoons`, `Real Estate Documentary Studio`, `Faceless Social Content Factory`, `Script Kitchen & Story Intelligence Engine`, `SITE — Smart Intelligence Trailer Engine`, and `Movie Anticipation Campaign Manager`)
2. **Advanced Smart Intelligence Clipping Studio** (`Universal Content Analysis`, `Viral Moment Discovery`, `Hook Engineering`, `Reaction Intelligence`, `Clip Review Queue`)
3. **AIPOS Brain Centre** (`Brain Feeding Centre`, `Discovery Intelligence`, `Teach AIPOS a New Skill`, `Knowledge Library`, `Brain Training Laboratory`, `Knowledge Distribution`)
4. **Shared Operating Foundation** (`Global Command Centre` with Resource Telemetry, `Cmd/Ctrl+K` Global Command Palette, `Provider Registry`, `Project & Asset Library`, `Team & Tasks`, `Quality & Rights Centre`, `Cost & Usage Centre`, `Settings, Roles & Audit Log`, plus isolated **15-tab Project Workspaces**).

---

## Screen & Route Inventory (30 Navigation Views + 15-Tab Project Workspace)

| Group | `ScreenId` | Component | Status |
| --- | --- | --- | --- |
| Command | `command-centre` | `CommandCentre.tsx` | Implemented (Demo) |
| Production | `production-home`, `production-movies`, `production-documentaries`, `production-cartoons`, `production-real-estate` | `ProductionStudio.tsx` | Implemented (Demo) |
| Production | `production-faceless` | `FacelessContentStudio.tsx` | Implemented (Demo) |
| Production | `production-script-engine` | `ScriptProductionEngine.tsx` | Implemented (Demo) |
| Production | `production-trailer`, `production-campaign` | `TrailerAndCampaignStudio.tsx` | Implemented (Demo) |
| Clipping | `clipping-home`, `clipping-analysis`, `clipping-discovery`, `clipping-hooks`, `clipping-reactions`, `clipping-queue` | `ClippingStudio.tsx` | Implemented (Demo) |
| Brain | `brain-home`, `brain-feeding`, `brain-discovery`, `brain-teach`, `brain-library`, `brain-lab`, `brain-distribution` | `BrainCentre.tsx` | Implemented (Demo) |
| Operations | `provider-registry`, `library`, `team-tasks`, `quality-rights`, `cost-usage`, `settings` | `OperationsScreens.tsx` | Implemented (Demo) |
| Workspace | `project-workspace` (15 Tabs: Overview, Plan, Research, Assets, Characters, Script, Storyboard, Shot List, Timeline, Tasks, Quality, Rights, Costs, Versions, Approvals) | `ProjectWorkspace.tsx` | Implemented (Demo) |

---

## Architecture & Component Inventory

- `server.ts` — Express server entry point on port `3000`, mounting Vite middleware in development and serving `dist/` in production.
- `server/routes/api.ts` — REST API endpoints:
  - Workspace & Projects: `GET /api/workspace`, `POST /api/workspace/reset`, `POST /api/projects`, `PATCH /api/projects/:id/control`, `PATCH /api/projects/:id/ad-policy`, `POST /api/projects/:id/sources`
  - Script Kitchen & Story Engine: `POST /api/production/scripts/suggest`, `POST /api/production/scripts/generate`, `POST /api/production/scripts/:id/evaluate`, `POST /api/production/scripts/:id/fine-tune`, `POST /api/production/scripts/:id/estimate-cost`, `POST /api/production/scripts/:id/toggle-saving`, `POST /api/production/scripts/:id/director-takeover`, `POST /api/production/scripts/scene`
  - SITE & Anticipation Campaign: `POST /api/production/trailers/:id/toggle-moment`, `POST /api/production/trailers/:id/spoiler-ceiling`, `POST /api/production/trailers/:id/lifecycle`, `POST /api/production/campaigns/:id/update`
  - Faceless Content Factory: `POST /api/production/faceless/channels`, `POST /api/production/faceless/topics`, `POST /api/production/faceless/topics/:id/advance`
  - Clipping, Brain & Operations: `POST /api/clipping/analyze`, `POST /api/clipping/candidates/:id/decision`, `POST /api/brain/feed`, `POST /api/brain/proposals/:id/decision`, `PUT /api/brain/distribution/:id`, `POST /api/brain/library/:id/status`, `POST /api/brain/discovery/:id/promote`, `POST /api/brain/skills`, `POST /api/tasks/:id/control`, `POST /api/rights/:id/decision`, `POST /api/approvals/:id/decision`, `POST /api/providers/:id/toggle`, `POST /api/notifications/:id/read`
- `server/services/geminiService.ts` — Server-side AI adapter routing (`gemini`, `openai`, `anthropic`, `custom`, `demo`) with untrusted-input isolation, prompt-injection guards, and deterministic offline DEMO fallbacks. No API keys are exposed to the browser.
- `server/store.ts` & `server/seedData.ts` — Authoritative server-side DEMO dataset and in-memory state store with correlation-ID audit logging.
- `src/types/aipos.ts` — Shared TypeScript domain contracts across frontend and backend.
- `src/components/` — `AppShell.tsx`, `CommandCentre.tsx`, `ProductionStudio.tsx`, `ScriptProductionEngine.tsx`, `TrailerAndCampaignStudio.tsx`, `FacelessContentStudio.tsx`, `ClippingStudio.tsx`, `BrainCentre.tsx`, `ProjectWorkspace.tsx`, `OperationsScreens.tsx`, `StudioOrchestrationStage3D.tsx`, `TiltCard3D.tsx`, and `Primitives.tsx`.

---

## Running Locally & Environment Variables

```bash
npm install
npm run dev
```

The server listens on `http://0.0.0.0:3000`. Copy `.env.example` to `.env` for local overrides; never commit real keys or expose provider secrets to browser bundles:
- `GEMINI_API_KEY` *(optional)* — Server-side `@google/genai` extraction & script generation.
- `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `CUSTOM_AI_BASE_URL` / `CUSTOM_AI_API_KEY` *(optional)* — Multi-provider server routing in Script Kitchen.

---

## Mock Adapter Boundaries, Limitations & Claude Code Handoff

| Capability | Classification | Notes |
| --- | --- | --- |
| Full navigation shell, 30 views, `Cmd/Ctrl+K` palette & 15-tab Project Workspaces | **Implemented (Demo)** | Responsive desktop/tablet/mobile UI with light/dark studio themes and strict project namespace isolation. |
| Script Kitchen (5 verticals, Viral stress-test, Costing & Director Takeover) | **Implemented (Demo)** | Full end-to-end stateful flow in server memory; optional live LLM routing via server secrets. |
| SITE Trailer Engine, Anticipation Campaign Manager & Faceless Content Factory | **Implemented (Demo)** | Traced moment provenance, spoiler ceilings, 11-state lifecycle, genuine-BTS campaign gates, and 14-step faceless backlog. |
| External Video/Voice/Map Providers (`Google Flow`, `VideoGrid.ai`, `Kling AI`, `HunyuanVideo.org`, `Fish Audio`, `ElevenLabs`, Maps) | **Unavailable / Mock Adapter** | Marked explicitly as preferred mock adapters until commercial APIs, rate limits, licences, and Owner approval are verified. |
| Sign-in, two-step sign-in, roles, project isolation, PostgreSQL storage and audit log | **Tested** | Details and test commands: `docs/product/feature-status-register.md`. |
| Object Storage, Background Worker Queues & External Publishing | **Planned** | Build order: `docs/product/roadmap.md`. Do not treat this as production-ready or live-publishing capable. |

### Production Contracts Needed for Engineering Handoff (M1–M8)

> History. The current reference is blueprint v3.0 (`docs/adr/0007-adopt-blueprint-v3.md`).

1. **Auth & RBAC Middleware**: Server-verified sessions, MFA for privileged roles, and enforcement of the 7-role approval boundary matrix.
2. **PostgreSQL Schema & Migrations**: Durable tables replacing `server/store.ts` memory state (`ProductionProject`, `TrailerCutPackage`, `CampaignItem`, `FacelessTopic`, `DocumentarySourceRecord`, `CostLedger`, `RightsRecord`, `Approval`, append-only `AuditEvent`).
3. **Object Storage & Signed URLs**: Private bucket isolation (`iso://<division>/<project>`) preserving immutable masters.
4. **Durable Queue & Cost Governor**: Idempotent workers (BullMQ / Cloud Tasks) enforcing `Estimate -> Reserve -> Settle -> Release`.

