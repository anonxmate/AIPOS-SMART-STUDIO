# AIPOS STUDIOS — Engineering Audit, Architecture & Roadmap (M0)

| | |
|---|---|
| Date | 10 December 2026 |
| Repository | `anonxmate/AIPOS-SMART-STUDIO`, branch `main`, commit `93a9e46` |
| Specification | AIPOS Studios Claude Code Engineering Blueprint v1.3 (incl. v1.2 body) |
| Mode | Read-only discovery. No application file was changed, nothing installed, no provider called, nothing deployed. |
| Status | **Awaiting Product Owner approval.** No implementation starts until approved. |

**How to read this report.** Every finding is tagged:

- **[FACT]** — read directly in the code, with a file and line reference.
- **[INFERRED]** — a reasonable conclusion from the code that I did not execute.
- **[EXTERNAL]** — from a web search on 10 Dec 2026; must be re-verified before any provider is enabled.
- **[DECISION]** — needs a Product Owner choice.

Feature status uses the blueprint taxonomy: **Implemented (Demo)**, **Tested**, **Partially Implemented**, **Planned**, **Unavailable**. No feature in this repository is **Tested**: there are no tests.

---

## 1. Executive summary

AIPOS Studios today is a **well-designed, navigable demo of the whole product**, not an early version of the production system. It is valuable — it fixes the product vocabulary, the screen map, the domain types and a sound set of governance ideas (approval gates, isolation namespaces, provenance, honest "mock" labels) — but almost everything behind the screens is simulated.

What is genuinely real:

1. **Server-side AI generation of a script package** (Gemini, OpenAI, Anthropic or an OpenAI-compatible endpoint) with a structured JSON schema. [FACT] `server/services/geminiService.ts:488-626`, `:986-1088`
2. **Server-side AI extraction of knowledge claims** from pasted text, with an untrusted-content boundary. [FACT] `geminiService.ts:114-208`
3. **Server-side AI analysis of a pasted transcript** into a clip candidate. [FACT] `geminiService.ts:290-398`
4. Keys are kept on the server; the browser only calls same-origin `/api`. [FACT] `src/lib/api.ts:20-33`

What is not real (all simulated, seeded, or state-flag only): persistence, authentication, roles, project isolation, file upload, media processing, video/voice generation, queues and workers, scheduling, embeddings and retrieval, cost ledger, rights checks, exports and publishing, and the entire Continuous Learning System.

The five most important findings:

| # | Finding | Severity |
|---|---|---|
| F1 | **All data lives in one in-memory object** and is lost on every restart. [FACT] `server/store.ts:41-45` | Critical for production |
| F2 | **No authentication; every write endpoint is open**, and every audit entry is hard-coded to "Adaeze Okonkwo (Owner)". If deployed publicly, anyone can approve gates, spend budget and trigger paid model calls. [FACT] `server/routes/api.ts` (all routes), `store.ts:62, 351, 591, 607` | Critical |
| F3 | **Project isolation is presentational.** `GET /api/workspace` sends every project's data to every browser; the frontend filters. [FACT] `api.ts:40-42`, `ProjectWorkspace.tsx:118-128` | Critical |
| F4 | **The scripting "viral score", "fine-tune" and cost estimate are fixed formulas, not AI or real data.** Scores start at 73–96 by construction and "projected lift" figures such as "+12% 3-second hold rate" are hard-coded strings. This conflicts with the blueprint's "no fabricated statistics" rule. [FACT] `geminiService.ts:1240-1316`, `:1318-1408`, `:1410-1523` | High (integrity) |
| F5 | **Script versions are overwritten in place**; fine-tuning replaces the package and the earlier version is lost. Director Takeover force-approves the viral and cost gates. [FACT] `store.ts:988`, `store.ts:1048-1057` | High |

**Recommendation.** Keep the stack (React 19 + Vite + Express + TypeScript) and the UI. Build the production system *underneath* it as a modular monolith with PostgreSQL, object storage and a durable job queue, migrating one domain at a time behind the existing `/api` contracts so every screen keeps working throughout. Treat the Continuous Learning System as part of the foundation (M1–M3), not a late add-on, exactly as v1.3 requires.

---

## 2. Repository structure and Git map

[FACT] 2 commits, 1 branch (`main`), no tags. 38 tracked files, ~22,300 lines.

```
AIPOS STUDIO/
├── server.ts                          43   Express entry; Vite middleware in dev, dist/ in prod
├── server/
│   ├── routes/api.ts                 893   34 REST endpoints, all unauthenticated
│   ├── store.ts                    1,540   In-memory AiposStore (the "database")
│   ├── seedData.ts                 1,813   Demo dataset (projects, providers, roles, tasks…)
│   └── services/geminiService.ts   1,526   AI calls, prompts, demo fallbacks, scoring formulas
├── src/
│   ├── App.tsx                       749   State-based router, global workspace state, ~30 handlers
│   ├── lib/api.ts                    365   Typed fetch client
│   ├── types/aipos.ts                767   Shared domain types (front + back)
│   ├── components/layout/AppShell.tsx 1,119 Nav, header, drawers, palette, new-project modal
│   ├── components/screens/ (9 files) ~9,800 One file per pillar
│   ├── components/three/ (3 files)  1,918   Three.js "orchestration stage"
│   └── components/ui/ (2 files)       353   Primitives, TiltCard3D
├── docs/MASTER_BUILD_PROMPT.md        20
├── public/assets/aistudio/*.pdf            Two internal specification PDFs (publicly served — see §15)
├── CLAUDE.md, README.md, .env.example, metadata.json
└── package.json, bun.lock, tsconfig.json, vite.config.ts
```

Missing from the repository: tests, CI, Dockerfile/deploy config, migrations, ADRs, the `docs/` tree listed in blueprint §20, an `npm` lockfile (only `bun.lock` exists while scripts use `npm`/`tsx`).

---

## 3. Existing technology stack

| Layer | Choice | Assessment |
|---|---|---|
| Language | TypeScript (`typescript ^7.0.2`), ESM | Keep |
| Frontend | React 19, Vite 8, Tailwind CSS v4, `motion` 12, `lucide-react` | Keep |
| 3D | `three` 0.187, used only on the Command Centre | Keep, but lazy-load (§16) |
| Backend | Express 4, run directly through `tsx` even in production | Keep Express; compile for production |
| AI SDK | `@google/genai ^3.8`; raw `fetch` for Anthropic/OpenAI/custom | Keep, wrap behind one model-router interface |
| Persistence | None (in-memory object) | Replace (§14) |
| Auth | None | Add (§15) |
| Tests / CI | None; `lint` = `tsc --noEmit` | Add |
| Hosting | Built for Google AI Studio / Cloud Run (`.env.example`, `metadata.json`) | [DECISION] |

[FACT] `package.json` name is still `react-example`; `start` uses `NODE_ENV=production tsx server.ts`, which does not work in Windows `cmd` and runs TypeScript at runtime in production. [FACT] `package.json:6-12`

---

## 4. Application architecture (as built)

```mermaid
flowchart LR
  B[Browser: React SPA\nApp.tsx holds one WorkspaceSnapshot] -- fetch /api/* --> E[Express router\nserver/routes/api.ts]
  E --> S[AiposStore\nin-memory object]
  S --> SD[seedData.ts]
  E --> G[geminiService.ts]
  G -- optional --> GM[Gemini API]
  G -- optional --> AN[Anthropic API]
  G -- optional --> OA[OpenAI / custom endpoint]
  E -- every response --> B
```

- **Routing.** No URL router. The current screen is `useState<ScreenId>` [FACT] `App.tsx:39`. No deep links; browser Back does nothing; refresh returns to the Command Centre.
- **State.** Every mutation returns the **entire** workspace snapshot, which replaces client state. [FACT] `App.tsx:126,148`. No polling, so other users' changes never appear.
- **Screens remount on every navigation** (`AnimatePresence` keyed on screen + project). [FACT] `AppShell.tsx:603-613`. This causes a real bug: "Inspect Proposal" lands on the first proposal instead of the selected one. [INFERRED] `BrainCentre.tsx:126-128, 778-779`
- **Domain rules live in two places**: vertical/genre/format catalogues are hard-coded in both `ScriptProductionEngine.tsx:106-319` and `ProductionStudio.tsx:125-228`, and they disagree.

---

## 5. Existing functional features (Implemented (Demo), server round-trip)

| Area | What works | Evidence |
|---|---|---|
| Projects | Create, pause/resume/cancel, change priority | `api.ts:58-116` |
| Script Kitchen | Idea suggestions (templates), AI script package generation, viral score, fine-tune, cost estimate, saving toggles, Director Takeover, manual scene append | `api.ts:129-418` |
| Brain | Feed text (and text files read in the browser), AI or demo claim extraction, injection keyword scan, proposal approve/reject/return/undo, distribution scope, retire/restore, discovery promote, skill plan create | `api.ts:420-572` |
| Clipping | Analyse pasted transcript (AI or demo), approve/correct/hold candidates, choose hook | `api.ts:574-657` |
| SITE / Campaign | Toggle trailer moments, spoiler ceiling (auto-deselects moments), lifecycle states, approve/deliver campaign items | `api.ts:727-799` |
| Faceless | Create channels and topics, advance the 14-step workflow | `api.ts:801-848` |
| Documentary sources | Add claim records with classification and reliability | `api.ts:850-892` |
| Operations | Task pause/resume/retry/cancel, rights decisions (Red forces hold), approval gates, provider approval flag, notifications | `api.ts:659-725` |

"Works" means the state changes in memory and an audit line is written. Nothing downstream executes.

## 6. Incomplete features (Partially Implemented)

| Feature | What is missing |
|---|---|
| Script versioning | Only a `version` string; fine-tune overwrites; no history, diff or restore. `store.ts:988` |
| Director Takeover | Creates two task records marked "running"; nothing runs. No shots, characters or assets created. `store.ts:1042-1161` |
| Cost governance | Reserve happens on takeover, but there is no settle, release or reconcile. `store.ts:1063-1067` |
| Trailer lifecycle | Any state can jump to any other; "Published" is a flag set by a checkbox. `store.ts:1281-1323` |
| Trailer spoiler control | Blocked moments fail silently and the UI still shows a success toast. `store.ts:1228-1235`, `App.tsx:450` |
| Campaign safeguards | Approving a campaign item clears its missing-asset alert — this defeats the "genuine BTS only" safeguard. `store.ts:1341-1343` |
| Brain URL intake | URL is format-checked only; nothing is fetched. `api.ts:436-439` |
| Brain file intake | Text files only, read in the browser and cut at 8,000 chars; PDFs get a placeholder. `BrainCentre.tsx:184-206` |
| Prompt-injection defence | Five regular expressions plus a tag boundary. `geminiService.ts:102-112` |
| Project control | "Resume" is offered for completed and cancelled projects. `ProjectWorkspace.tsx:222-242` |

## 7. Prototype-only features (UI or seed data only)

Brain Training Lab, Discovery Intelligence (seed findings, no crawler), knowledge "usage count" and analytics, learning lifecycle (decorative list), skill plans (no execution), clipping hooks and reactions views, clip score-weight sliders (not saved), source "monitor" (a CSS box, no video), subtitle studio and SRT/VTT/ASS previews (fake timecodes, no download), shot list and storyboard (derived text, no images), Timeline (hard-coded SEQ 01–04), 9 of the 14 SITE sections (one generic card), cost ledger, telemetry, roles and RBAC table, feature maturity matrix, Team view (no teams exist), provider registry (approval flag has no effect), all Three.js visuals. Evidence: frontend audit, `OperationsScreens.tsx:31-97`, `TrailerAndCampaignStudio.tsx:653-718`, `ProjectWorkspace.tsx:159-203, 984-1020`.

To the prototype's credit, the in-app maturity matrix is largely honest about this. [FACT] `OperationsScreens.tsx:31-97`

---

## 8. Existing Gemini functionality (complete inventory)

| # | Function | Model | Prompt location | Output | Notes |
|---|---|---|---|---|---|
| G1 | `generateProductionScriptWithGemini` | `gemini-4-hydrogen` | System instruction `geminiService.ts:538-539`; per-vertical rules `:500-511`; user prompt `:520-532` | Strict JSON schema `:541-617` (logline, treatment, hooks, 5 titles, beat sheet, scenes, packaging, research dossier, guardrail note) | Spark wrapped in `<creative_spark>`, cut at 6,000 chars |
| G2 | `extractKnowledgeWithGemini` | `gemini-4-hydrogen` | `:130-145` | JSON schema `:147-194` (claims with fact/opinion/hypothesis/instruction, confidence, provenance, suggested divisions/engines) | Content inside `<untrusted_source_material>`, cut at 12,000 chars |
| G3 | `analyzeClipSourceWithGemini` | `gemini-4-hydrogen` | `:298-318` | JSON schema `:320-…` | Transcript text only |
| G4 | `generateProductionScriptWithExternalProvider` | Anthropic `claude-sonnet-4-20250514` default; OpenAI `gpt-4o`; custom `llama-3.3-70b-versatile` | `:1000-1016` | Same shape as G1, but **schema stated in prose only**; Anthropic output is extracted with a `{…}` regex | No schema validation on parse |
| — | Demo fallbacks | none | `:210, :400, :628` | Deterministic templates per vertical | Valuable as offline fixtures |

Risks in the Gemini layer:

1. **Model ID `gemini-4-hydrogen` is unverified.** [EXTERNAL] Current Gemini API model listings found today show IDs such as `gemini-4-argon` and `gemini-3.8-flash`; `gemini-4-hydrogen` did not appear. It may be an AI Studio–internal alias. If it is not valid on a normal API key, every Gemini path fails with a 502. It is hard-coded in four places and should become configuration.
2. **No runtime validation** of model JSON — responses are cast with `as`. A malformed or partial response flows straight into the store. [FACT] `:203, :625, :1046, :1087`
3. **No timeouts, retries, token/cost recording or usage metering** on any call.
4. **The "Brain knowledge applied" field is invented by the model**: no knowledge is retrieved and passed in, but the schema asks the model to list `brainKnowledgeApplied`. [FACT] `:598-603` This is the most important honesty issue to fix in the scripting flow.

---

## 9. Scripting Studio — preservation and integration plan

### 9.1 What exists (ScriptProductionEngine.tsx, 2,037 lines, + server)

| Capability | Status | Evidence |
|---|---|---|
| 5 verticals with per-vertical genres, formats, tones, sparks | Implemented (Demo) — client-side config | `ScriptProductionEngine.tsx:106-319` |
| Length tiers, duration slider, story "flavours" | Implemented (Demo) | `:803-1004` |
| Story idea suggestions | Implemented (Demo) — templates, not AI | `geminiService.ts:1090` |
| Logline, treatment, hooks, alternate titles | Implemented — AI | G1 |
| Beat sheet `{act, beat, directorNote}` | Implemented — AI | G1 |
| Scenes: heading, cue, video prompt, VO direction, speaker, one dialogue line, continuity note, tag | Implemented — AI | G1 |
| Research dossier and verification checklist | Implemented — AI (unverified content) | G1 |
| Packaging draft (thumbnail, description, tags) | Generated but **never shown** | `aipos.ts:543` |
| Multi-provider routing (Demo/Gemini/OpenAI/Anthropic/Custom) | Implemented | `api.ts:194-290` |
| Viral test, fine-tune, cost estimate, saving toggles | Implemented (Demo) — formulas | §1 F4 |
| Director Takeover → 2 tasks, budget reserve, approval gate | Implemented (Demo) | `store.ts:1042` |
| Writers Room manual scene append | Implemented — writes to the **first** package of the project, not the selected one | `store.ts:1187` |
| Synopsis (separate), full treatment document, outline, sequences | **Absent** |
| Multi-line dialogue, parentheticals, transitions | **Absent** — one line per scene |
| Structured sluglines (INT/EXT, location, time) | **Absent** — free text only |
| Screenplay formatting and editor | **Absent** — read-only cards |
| Character bible, arcs, relationships, voice profiles | **Absent** in scripting; seed-only characters in the workspace |
| Story DNA | **Absent** (tone/genre fields only) |
| Source/claim linkage for documentary scripts | **Absent** in script; separate claim register in workspace |
| Version history, compare, restore, immutable approved versions | **Absent** |
| Export (PDF, Fountain, FDX, DOCX) | **Absent** — clipboard copy of one prompt only |
| Storyboard images, shot list entities | **Absent** — derived text |
| Handoff to scenes/shots/characters/assets/voice/sound/QC tasks | **Absent** beyond the two task records |
| Localisation of scripts | **Absent** |

### 9.2 What to preserve

1. **The G1 prompt chain and its JSON schema** — the per-vertical rules (`:500-511`) encode valuable editorial policy (documentary `[VERIFY PRIMARY INTERVIEW SOURCE]`, real-estate `[LABEL: PROPOSED RENDER]`, cartoon canon locks).
2. **The demo fallback generators** — become offline test fixtures and the "no-key" mode.
3. **The Script Kitchen UX flow** (Length → Ideas → Flavours → Title → Idea → Cook → Script/Viral/Costing/Director tabs) and the vertical config.
4. **The `ScriptPackage` shape** — becomes version 1 of a stored `ScriptVersion` payload.
5. **The multi-provider router** — becomes the model-routing adapter.

### 9.3 Integration and migration sequence

1. **Freeze golden fixtures.** Capture 5 demo-mode outputs (one per vertical) and, with owner approval, 5 real Gemini outputs as JSON fixtures. Write regression tests asserting the schema and the editorial markers survive.
2. **Validate at the boundary.** Add a Zod schema equal to today's `ScriptGenerationOutput`; parse every provider response through it. No behaviour change.
3. **Persist without changing the API.** Move `ScriptPackage` into PostgreSQL tables `script`, `script_version` (immutable JSON payload + structured columns), keyed to the project. `POST /api/production/scripts/generate` keeps its request/response shape.
4. **Make fine-tune create a new version** (parent pointer + change summary) instead of overwriting; add version list, side-by-side compare and restore.
5. **Make honesty fixes visible.** Relabel the viral score as "Heuristic readiness check (not a prediction)"; remove hard-coded "+12%"-style lift strings or mark them as illustrative; replace the "fine-tune" string edits with a real AI rewrite that returns a new version for review. Stop asking the model for `brainKnowledgeApplied` until retrieval exists; then fill it with real Brain references.
6. **Gate Director Takeover properly**: require an approved script version and an approved cost estimate; never auto-approve.
7. **Extend, do not duplicate.** Add the canonical blueprint objects (Story DNA, synopsis, treatment, outline, scene breakdown with structured sluglines, multi-block dialogue, characters, claims, shots, handoff) as new fields/tables around the existing package, generated by additional prompt steps, so the current one-shot "Cook" remains available.
8. **Screenplay editor and export** (Fountain as the internal text format; PDF and FDX export) once the structured model exists.
9. **Handoff** creates real Scene, Shot, Character, Location and Task records with stable IDs.

Migration risk: low. The data is demo-only and in memory, so there is no user data to migrate; the risk is breaking the UI flow, which the fixtures and API-compatibility rule prevent.

---

## 10. Existing Brain architecture

[FACT] The Brain is a set of arrays in the workspace object: `submissions`, `proposals`, `knowledgeLibrary`, `discoveryFindings`, `skillPlans`. The lifecycle implemented is: submit text → (AI or demo) extract claims → proposal `awaiting_approval` → approve copies it into the library as `approved_active` → retire/supersede. Distribution is a scope label plus division/engine/project lists.

There is **no retrieval**: no chunking, embeddings, index, search, or injection of knowledge into any agent or prompt. Approved knowledge does not influence any generation. "Usage count" is seed data. The Training Lab and Discovery are display-only. Skill plans are records with no procedure, no execution and no evaluation.

What is worth keeping: the proposal → approval → library flow, the change-type split (Knowledge update / Intelligence improvement / Capability expansion), scope labels, the extraction schema (G2) and the untrusted-material boundary.

---

## 11. Continuous Learning & Intelligence System — architecture proposal

This is a first-class platform module ("Learning & Intelligence Centre") sharing the Core Brain data model, per blueprint v1.3 §2–§9.

### 11.1 Honest framing (to be shown in the product)

AIPOS learns at the **system level**: it accumulates verified knowledge, retrieves it into tasks, turns lessons into versioned skills (prompt modules, checklists, workflow templates, tool recipes), evaluates them against baselines, and distributes the ones that measurably help. It does **not** change the weights of Gemini, Claude, Fish Audio, Flow or any third-party model. Optional provider fine-tuning is a separate, explicitly approved workflow, only where a provider documents it.

### 11.2 Components (inside the modular monolith)

```mermaid
flowchart TB
  subgraph Intake
    SR[Source Registry\nallow/deny lists, rights, schedules]
    CI[Course & Material Ingestion\ncourse→module→lesson→asset]
    WD[Web Discovery\nofficial docs, changelogs, RSS]
  end
  subgraph Pipeline [Durable job pipeline]
    PX[Parse · OCR · Transcribe]
    CH[Chunk · Embed · Index]
    EX[Claim/procedure extraction]
    VF[Verify · Dedupe · Conflict · Freshness]
  end
  subgraph Brain [Core Brain]
    KB[(Knowledge items, chunks, claims\npgvector + full-text)]
    RT[Retrieval & Context Assembly\nscope-filtered, token-budgeted]
  end
  subgraph Improve
    SF[Skill Foundry\nproposals → versions]
    EL[Evaluation Lab\ndatasets, baselines, regression]
    TI[Tool Intelligence\ncapability matrix, change detection]
  end
  GV[Governance\nClass A/B/C changes, approvals, rollback]
  AN[Learning Analytics & Audit]
  SR --> WD & CI --> PX --> CH --> EX --> VF --> KB
  KB --> RT --> Agents[Production agents & studios]
  Agents -- outcomes, corrections, QC --> EX
  KB --> SF --> EL --> GV --> Distribute[Distribution to scopes]
  TI --> EL
  GV --> AN
```

### 11.3 Key design decisions

- **Retrieval store:** PostgreSQL with `pgvector` plus PostgreSQL full-text search (hybrid ranking). One database, transactional with the rest of the data, row-level scope filtering. A separate vector service is not justified at this scale.
- **Scope enforcement:** every chunk carries `workspace_id`, `scope` (global / division / project / owner / experimental) and `project_id`; retrieval queries always filter by the caller's permitted scopes on the server. Experimental items are never retrievable by production agents.
- **Trust states:** Submitted → Extracted → Unverified → Corroborated → Verified → Approved → (Superseded | Disputed | Rejected), stored per item with evidence.
- **Change classes:** A (low-risk, reversible, auto-apply under an owner policy), B (material — shadow test + regression evidence + explicit approval), C (critical — owner only, never self-approved). Enforced in code by a policy table the Brain cannot write to.
- **24/7 operation:** a scheduler enqueues learning cycles into the durable queue; each run has a run ID, trigger, scope, sources, model, prompt/skill versions, tokens, cost, result and errors. Global pause, per-source pause, emergency stop and daily/monthly spend caps checked **before** each job.
- **Web discovery** is allowlist-only, fetches official docs/changelogs/RSS where permitted, respects robots and rate limits, diff-detects changes, and never bypasses paywalls, CAPTCHAs or logins. Fetching runs through an outbound-restricted worker (SSRF protection).
- **Skill Foundry output** is data, not code: a skill is a versioned record (purpose, inputs/outputs schema, procedure, prompt module, permissions, tests). Agents load approved skill versions at task time. Nothing the Brain produces can grant permissions, raise budgets or edit policy.
- **Evaluation Lab:** datasets of cases + expected properties; runs compare baseline vs candidate (LLM-as-judge **plus** deterministic checks), store scores, and block promotion on regression.

### 11.4 Learning data model (extends §19, no duplicate Brain tables)

`learning_source`, `learning_collection` / `course` / `course_module` / `lesson` / `lesson_asset`, `knowledge_item`, `knowledge_chunk` (embedding), `knowledge_claim`, `learning_run` / `discovery_run` / `ingestion_job`, `skill` / `skill_version` / `skill_evaluation`, `tool_capability` / `provider_change` / `provider_test`, `evaluation_dataset` / `evaluation_case` / `evaluation_run`, `knowledge_distribution`, `retrieval_event` / `retrieval_feedback`, `learning_approval`, plus the shared `audit_event`.

---

## 12. Course ingestion architecture

1. **Create Course Collection** (title, provider, author, subject, target divisions, objectives, **access rights declaration**, licence notes).
2. **Upload** multi-file packs (PDF, DOCX, PPTX, XLSX, images, audio, video, SRT/VTT, ZIP) through signed upload URLs straight to private object storage; originals are immutable and hashed (SHA-256). Archive-bomb, size and type limits; malware scan before processing.
3. **Structure detection**: folder names, file order and document headings → course → module → lesson → asset; owner can correct the tree.
4. **Extraction workers**: text from PDF/DOCX/PPTX (page/slide numbers kept); OCR for scans/slides; transcription with timestamps and speakers for audio/video (provider chosen in §13); keep page, slide, timestamp provenance on every chunk.
5. **Lesson notes** generated per lesson: key concepts, definitions, procedures, examples, warnings, exercises; each item cites its chunks.
6. **Concept links** to existing knowledge, workflows and tool capabilities; duplicates and contradictions flagged, both versions kept.
7. **Learning report** per course: understood / uncertain / applicable divisions / testable skills / needs human review.
8. **Skill proposals** from procedural lessons → Skill Foundry → Evaluation Lab.

Third-party services this needs (all [DECISION], all mocked until verified): OCR (e.g. Google Document AI or Tesseract self-hosted), transcription (e.g. Gemini audio, Google Speech-to-Text, or self-hosted Whisper), embeddings (e.g. Gemini embedding model), malware scanning (e.g. ClamAV container or a cloud scanner).

---

## 13. Connected provider audit

[FACT] In the code, the only providers actually connected are the **reasoning models** (Gemini, Anthropic, OpenAI, custom). Every video, voice and maps provider is a **seed record with `adapterMode: 'mock-sandbox'`**; there is no adapter code for any of them. [FACT] `seedData.ts:1013-1165`

| Provider | Role (owner order) | Official API? [EXTERNAL] | Integration verdict |
|---|---|---|---|
| **Google Flow** | Video #1 | Flow is a consumer filmmaking app (labs.google). **No public Flow API found.** The models behind it are reachable via the Gemini API / Vertex AI. Search results indicate the Veo 3.1 *preview* IDs in the Gemini API were retired on 22 Oct 2026 and that video generation now points to a "Gemini Omni Flash" model — **unconfirmed; must be checked on ai.google.dev**. | Do **not** automate the Flow UI. Build a "Google video" adapter on the official Gemini API / Vertex AI video model; keep Flow as a supervised manual path. |
| **VideoGrid.ai** | Video #2 | **No official developer API documentation found.** Similarly named products (VidGrid, Veevid) are unrelated. | Unavailable until the owner obtains API docs and commercial terms from the vendor. Mock only. |
| **Kling AI** | Video #3 | An official API exists (kling.ai developer pricing page). Billed by prepaid resource packs separate from web subscriptions; third-party reports cite trial credit, 5–20 concurrent tasks, and pack expiry. | Feasible. Needs owner account, rate card and commercial-use check. |
| **HunyuanVideo.org** | Video #4 | Ownership of the `.org` domain **could not be confirmed as Tencent**. Official routes: open-source weights (Tencent GitHub/Hugging Face, custom licence) and Tencent Cloud API; hosted via fal/Replicate. | Treat `hunyuanvideo.org` as unverified. Prefer Tencent Cloud API or an approved host; self-hosting needs GPUs. |
| **Fish Audio** | Voice #1 | Official REST API (`POST /v1/tts` at `api.fish.audio`) and Python/JS SDKs; documented models include `s3-pro`. Commercial rights for the hosted API **not confirmed** from official terms; self-hosted weights have non-commercial/community licences. | Feasible. Confirm paid-plan commercial rights and voice-cloning consent terms. |
| **ElevenLabs** | Voice #2 | Well-established official API and SDKs (not re-verified today). | Feasible as fallback. Confirm plan, commercial rights, voice-clone consent. |
| **Gemini (reasoning)** | Reasoning | Official API. Model ID in code is unverified (§8). | Connected. Make model IDs configuration; record usage. |
| **Google Maps / Earth imagery** | Real-estate visuals | Official APIs exist, but **broadcast/film use of map imagery has its own attribution and licensing rules**. | Planned; rights review before any use. |

**Adapter architecture.** One interface per modality, provider-neutral:

```ts
interface VideoGenerationAdapter {
  id: string; capabilities(): ProviderCapability[];
  estimate(req): CostEstimate;                    // before reservation
  submit(req, idempotencyKey): ProviderJobRef;     // async, returns job ref
  poll(ref) | handleWebhook(payload): JobStatus;  // never block a request
  cancel(ref): void; fetchResult(ref): StorageObjectRef;
}
```

The router picks a provider by owner order, capability, enabled flag, health and budget; it never reorders providers on its own. Each call records provider, model/version, request hash, cost, attempt and output checksum. Keys live in a secrets manager, referenced by ID.

---

## 14. Database and storage assessment

**Current:** none. [FACT] `store.ts:41-45` (memory), seed reset on `/api/workspace/reset`. Seed `storageKey` values such as `s3://aipos-demo/...` point nowhere.

**Recommended:**

| Need | Choice | Why |
|---|---|---|
| Relational data | **PostgreSQL 16+** | Transactions, foreign keys, row-level security for scope, JSONB for versioned payloads |
| ORM / migrations | **Drizzle ORM + drizzle-kit** (alternative: Prisma) | TypeScript-first, SQL-transparent, reversible SQL migrations |
| Vector + search | **pgvector + Postgres full-text** | One database; hybrid retrieval; scope filters in SQL |
| Object storage | **S3-compatible bucket** (Google Cloud Storage if staying on Google Cloud) | Private buckets, signed URLs, lifecycle rules |
| Durable jobs | **pg-boss** (Postgres-backed queue) to start | No extra infrastructure, transactional enqueue (outbox for free), retries, cron schedules, dead-letter. Move hot media workloads to Cloud Tasks/BullMQ only if measured load requires it. |
| Media processing | **FFmpeg** in a separate worker container | Probe, proxy, thumbnails, waveforms, transcode, QC checks |

---

## 15. Authentication and security assessment

| # | Finding | Severity | Evidence |
|---|---|---|---|
| S1 | No authentication or sessions on any endpoint | Critical | `api.ts` all routes |
| S2 | No authorisation; anyone can approve gates, set rights to Green, enable providers, reset all data | Critical | `api.ts:44, 695, 674, 710` |
| S3 | All projects' data sent to every client; isolation is visual only | Critical | `api.ts:40` |
| S4 | Unmetered, unauthenticated routes that trigger paid model calls (cost-abuse risk once keys are set) | High | `api.ts:147, 420, 574` |
| S5 | Audit actor hard-coded; audit log is mutable memory | High | `store.ts:62, 1518-1535` |
| S6 | Custom AI base URL is env-controlled (fine), but future URL fetching (Brain) needs SSRF controls | Medium (future) | `geminiService.ts:1051` |
| S7 | Prompt-injection defence is 5 regexes; retrieved knowledge not yet isolated (no retrieval exists) | Medium | `geminiService.ts:102-112` |
| S8 | No rate limiting, no security headers, no CSRF protection, no request validation library | Medium | `server.ts` |
| S9 | Server binds `0.0.0.0` | Low (normal for containers) | `server.ts:36` |
| S10 | Internal spec PDFs are in `public/` and therefore downloadable by anyone from the deployed site | Low–Medium | `public/assets/aistudio/*.pdf` |
| S11 | Provider error bodies (up to 220 chars) are returned to the browser | Low | `geminiService.ts:1040, 1082` |
| — | **No secrets committed.** `.env*` ignored; `.env.example` has placeholders only; no key-like strings found | Good | `.gitignore`, scan |
| — | No `dangerouslySetInnerHTML`, `eval`, localStorage, or browser calls to external APIs | Good | frontend audit |

**Recommended auth:** server-side sessions (HTTP-only, SameSite cookies) with a self-hosted library on PostgreSQL — **Better Auth** is my recommendation (email + passkeys, optional Google sign-in, MFA plugin) — or a managed provider such as Clerk/Firebase Auth if you prefer not to run auth yourself. [DECISION] RBAC with the existing 7 roles, enforced in middleware and in every query by workspace and project membership. Postgres row-level security as a second line of defence for project-scoped tables.

---

## 16. Performance and scalability assessment

- Every mutation returns the **whole workspace** (~all collections). Fine for a demo; with real data it will become megabytes per click. Replace with per-resource endpoints, pagination and TanStack Query caching. [FACT] `App.tsx`
- **No code splitting**: all screens and Three.js load on first paint. [INFERRED] Lazy-load screens and the 3D stage.
- The 3D stage renders every frame even when paused or off-screen. [FACT] `StudioOrchestrationStage3D.tsx:544, 643`
- Single-file screens of 800–2,000 lines with 20–30 `useState` hooks each — slow to change safely. Split per sub-view as each area is touched.
- Colour tokens defined in CSS are unused; ~333 hard-coded hex values. Consolidating tokens makes theming and accessibility fixes cheap.
- Long work (video, transcription, ingestion) must never run inside an HTTP request; today the AI calls do (synchronous, no timeout).

---

## 17. Missing backend functionality

Auth, sessions, RBAC and membership; persistence and migrations; per-resource REST APIs with validation, pagination and idempotency keys; uploads and media pipeline; object storage; durable queue, workers, scheduler, retries, dead-letter, pause/resume/cancel; cost reserve/settle/release/reconcile ledger with hard caps; provider adapters and router; secrets management; usage metering; retrieval (embeddings, search, context assembly); evaluation runner; notifications delivery (email/in-app real-time); immutable audit log; export generation (PDF/FDX/SRT/VTT); observability (structured logs, metrics, traces, error tracking); backups and restore; CI/CD.

## 18. Required API integrations (all [DECISION], none enabled without approval)

| Purpose | Candidate(s) | Needed by |
|---|---|---|
| Reasoning / extraction | Gemini (existing), Anthropic, OpenAI | M1+ |
| Embeddings | Gemini embedding model (or OpenAI) | Learning M1 |
| Transcription + diarisation | Gemini audio / Google STT / self-hosted Whisper | Clipping M4, Learning M2 |
| OCR | Google Document AI / Tesseract | Learning M2 |
| Video generation | Google (Gemini API/Vertex video model), Kling, Tencent Hunyuan; VideoGrid pending | M5 |
| Voice | Fish Audio, ElevenLabs | M5 |
| Malware scan | ClamAV / cloud scanner | M2 |
| Email notifications | e.g. Resend / SendGrid | M2 |
| Publishing (later) | YouTube Data API, TikTok, Meta Graph — approval-gated | M6+ |
| Maps imagery | Google Maps Platform (licence review) | M6 |

---

## 19. Data model recommendations

Keep the existing TypeScript names where they exist; move them to the database with these rules: UUID primary keys; `workspace_id` on every row; `project_id` on every project-scoped row; `created_by`, `created_at`, `updated_at`, `version`, `correlation_id`; approved versions immutable (new row per version); soft delete with approval for hard delete.

```mermaid
erDiagram
  WORKSPACE ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : has
  WORKSPACE ||--o{ PROJECT : owns
  PROJECT ||--o{ PROJECT_MEMBER : has
  PROJECT ||--o{ SCRIPT : has
  SCRIPT ||--o{ SCRIPT_VERSION : versions
  SCRIPT_VERSION ||--o{ SCENE : contains
  SCENE ||--o{ SHOT : contains
  PROJECT ||--o{ CHARACTER : has
  CHARACTER ||--o{ CHARACTER_VERSION : versions
  PROJECT ||--o{ ASSET : has
  ASSET ||--o{ ASSET_VERSION : versions
  ASSET_VERSION }o--|| STORAGE_OBJECT : stored_as
  PROJECT ||--o{ TASK : has
  TASK ||--o{ AGENT_RUN : attempts
  AGENT_RUN }o--o| PROVIDER_RUN : calls
  PROVIDER_RUN }o--|| PROVIDER : uses
  PROJECT ||--o{ BUDGET : limits
  BUDGET ||--o{ COST_ENTRY : records
  PROJECT ||--o{ RIGHTS_RECORD : tracks
  PROJECT ||--o{ APPROVAL : requires
  WORKSPACE ||--o{ KNOWLEDGE_ITEM : stores
  KNOWLEDGE_ITEM ||--o{ KNOWLEDGE_CHUNK : chunked
  KNOWLEDGE_ITEM ||--o{ KNOWLEDGE_CLAIM : asserts
  LEARNING_SOURCE ||--o{ KNOWLEDGE_ITEM : produces
  SKILL ||--o{ SKILL_VERSION : versions
  SKILL_VERSION ||--o{ EVALUATION_RUN : evaluated_by
  WORKSPACE ||--o{ AUDIT_EVENT : logs
```

Clipping, trailer/campaign, faceless and documentary-source tables follow blueprint §5.1 and the existing types (`ClipCandidate`, `TrailerCutPackage`, `CampaignItem`, `FacelessTopicItem`, `DocumentarySourceRecord`).

**Fix during migration:** the isolation namespace is inconsistent — seeds use `iso://prod/…` and `iso://clip/…`, new projects get `iso://production/…` and `iso://clipping/…`. [FACT] `seedData.ts:30`, `store.ts:136` Choose one format.

---

## 20. Agent architecture

- **Coordinator** per project workflow owns the dependency graph and canonical state; **specialist agents** (the 15 departments) receive an `AgentTask` envelope (blueprint §7.2) and return structured output validated by schema.
- Agents are **configurations, not processes**: (role prompt module + approved skill versions + allowed tools + provider allowlist + budget). They run as queue jobs.
- **Context assembly**: before each run, retrieve scoped Brain knowledge (top-k, token-budgeted, with citations) and attach references to the run record.
- **Tool calls** go through the provider router and cost governor; an agent cannot call a provider directly.
- **Least privilege**: an agent's permissions are set by the task envelope, which only humans or approved policies create. Agents cannot approve their own outputs or raise their budget.
- **Outcome capture**: every run returns outputs, sources used, QC results and human corrections → fed to the Learning pipeline.
- Start with 3–4 agents that matter for the first pilot (Script, Research/Verification, Storyboard/Shot Plan, Voice) before scaling to all departments.

## 21. Background job architecture

- **Queue:** pg-boss on PostgreSQL. Job types: `ingest.*`, `learning.*`, `media.*`, `provider.*`, `agent.run`, `export.*`, `notify.*`.
- **Every job** has an idempotency key, correlation ID, attempt counter, bounded exponential retry, dead-letter queue, checkpoint data, and pause/resume/cancel honoured between steps.
- **Workers** run as separate processes from the API (same codebase, different entry point), so heavy media and learning work scale independently.
- **Provider jobs** are async: submit → store provider job ref → poll or webhook → fetch result to storage → settle cost.
- **Scheduler:** pg-boss cron for learning cycles, freshness checks and provider-change monitoring; a global "learning enabled" switch and spend cap checked at enqueue and at run time.
- **Outbox:** domain writes and job enqueue happen in the same Postgres transaction.

## 22. Cost management architecture

- **Ledger states:** estimate → reserve (atomic, `SELECT … FOR UPDATE` on the budget row) → execute → settle actual → release remainder → reconcile against provider invoices.
- **Attribution:** project, episode, scene, shot, clip, trailer, task, agent run, provider, model, attempt.
- **Limits:** workspace, project and learning-system budgets; per-task ceilings; approval thresholds; hard stop at 100%; no automatic retries that cost money beyond the ceiling.
- **Rate cards** are versioned records with a verification date; estimates show uncertainty. Unknown price → task cannot run without owner approval.
- **The existing formula estimator** stays as the "rough estimate" view, clearly labelled, until real rate cards exist.

---

## 23. Risks and technical limitations

| Risk | Impact | Mitigation |
|---|---|---|
| Google Flow has no public API | Primary video provider cannot be automated | Use the official Google video model via Gemini/Vertex API; Flow as manual path |
| VideoGrid.ai API not found | Second provider unavailable | Owner contacts vendor; keep mock |
| `hunyuanvideo.org` ownership unclear | Possible unofficial reseller | Use Tencent Cloud API or approved host |
| Gemini model ID unverified; Google video model IDs changing | Generation failures | Model IDs in config; health checks; `models.list` at startup |
| Commercial rights for generated voice/video unclear | Legal exposure | Verify terms per provider before enablement; rights register |
| "24/7 learning" cost growth | Runaway bills | Hard caps, allowlists, per-cycle budgets, emergency stop |
| LLM-as-judge evaluation bias | False "improvements" | Combine with deterministic checks and human review for Class B |
| Copyrighted course material | Legal exposure | Owner rights declaration per collection; no redistribution |
| Scope creep: the spec is very large | Nothing ships | Strict vertical slices with exit criteria per milestone |
| Single-developer bus factor (Claude Code + owner) | Slow review | ADRs, feature-status register, small PRs, CI |
| AI Studio re-export overwriting Git work | Lost changes | Git is source of truth; never re-import over `main`; UI experiments via branches |

---

## 24. Recommended implementation roadmap

> Replaced on 15 December 2026 by `docs/product/roadmap.md` (ADR 0007). Kept as history.

Principles: small approved vertical slices; existing screens keep working at every step; mocks stay mocks until verified; every milestone ends with test evidence and owner sign-off. Learning milestones (L-) are interleaved, not deferred.

### M0 — Discovery & design (this document) ✅ pending approval
Exit: owner approves architecture, decisions in §25, and the M1 scope. Then: tag `prototype-baseline-v0`, create `docs/` tree, ADRs 001–006, feature-status register.

### M1 — Secure foundation
- **Objective:** real users, workspaces, projects and audit with isolation, without breaking the UI.
- **Features:** auth (sign-in, sessions, MFA for Owner), 7 roles, workspace + project membership, server-side authorisation middleware, append-only audit log with real actor, Postgres schema for identity/projects/approvals/notifications/audit, `/api/workspace` replaced by scoped endpoints (keep a compatibility endpoint during transition), URL routing (deep links), CI (typecheck, lint, unit, build), security headers, rate limiting, Zod validation on every route, move spec PDFs out of `public/`.
- **Reuse:** all screens, `aipos.ts` types, `api.ts` client, store logic as service functions.
- **New:** `server/db/*`, `server/auth/*`, `server/middleware/*`, migrations, seed script (demo data becomes a seed for a "Demo workspace").
- **Database:** users, sessions, workspaces, memberships, roles, projects, project_members, approvals, notifications, audit_events.
- **Security:** IDOR tests, cross-project access tests, no client secrets check.
- **Tests:** Vitest unit + Supertest integration + Playwright smoke for login and project isolation.
- **Exit:** user in project A cannot read or change project B (automated test); all existing screens load from Postgres; CI green.

### L1 — Brain foundation (parallel with late M1)
- Source registry, knowledge item/chunk/claim tables, provenance, trust states, versioning, scoped retrieval (pgvector + FTS), owner controls (enable/pause/caps), audit. Migrate existing proposal/library flow onto it.
- **Exit:** approved knowledge is retrievable only within its scope; Gemini script generation receives real Brain references (replacing the invented `brainKnowledgeApplied`).

### M2 — Shared platform
- Object storage + signed uploads, malware scan, media probe/proxy/thumbnail worker (FFmpeg), pg-boss queue + workers + dead-letter + pause/resume/cancel, real task records driven by jobs, cost ledger (reserve/settle/release), provider registry + adapter interface (mock adapters first), secrets manager, notifications (in-app real-time + email), structured logging.
- **Exit:** upload → scan → proxy → asset version with checksum; duplicate job prevented by idempotency; concurrent reservations cannot overspend (test).

### L2 — Feed the Brain & Course Academy
- File/URL ingestion (allowlisted fetch with SSRF guard), course hierarchy, PDF/DOCX/PPTX extraction, OCR, transcription, chunking/indexing, lesson notes, learning reports, prompt-injection test suite.
- **Exit:** multi-module course pack ingested with page/slide/timestamp provenance; cited Q&A across the course; injection test documents are neutralised.

### M3 — Scripting Studio v2 (preserved and extended) + Production MVP
- §9.3 steps 1–9: golden fixtures, Zod validation, persisted immutable versions, compare/restore, honest labelling, real AI rewrite, gated takeover, Story DNA, synopsis/treatment/outline, structured scenes and multi-block dialogue, characters bible, documentary claim linkage, screenplay editor, Fountain/PDF/FDX export, real handoff to scenes/shots/characters/tasks.
- **Exit:** every preserved Gemini flow passes regression fixtures; concept → approved script version → shot list and tasks with stable IDs.

### L3 — Continuous discovery
- Scheduler, approved source registry, official docs/changelog monitoring, diff detection, dedupe, freshness/expiry, outage recovery, cost caps.
- **Exit:** a monitored changelog change produces a capability proposal and an owner alert; scheduled cycles resume after a simulated outage without duplicates.

### M4 — Clipping MVP
- Authorised source upload, transcription + diarisation, moment candidates with exact timecodes and context, hooks traced to evidence, real video preview player, reframe/caption export via FFmpeg, rights flags, QC.
- **Exit:** an authorised source produces a downloadable 9:16 clip with captions and a full trace back to source timecodes.

### L4/L5 — Skill Foundry & Evaluation Lab
- Skill proposals from lessons and from production outcomes, sandbox/shadow runs, evaluation datasets and baselines, regression gate, before/after reports, Class A/B/C governance.
- **Exit:** a lesson becomes a skill, beats baseline on a fixed dataset, is approved, distributed, then rolled back successfully; a harmful skill is rejected and never distributed.

### M5 — Provider enablement & production pilot (needs owner approval per provider)
- Real adapters in owner order once verified: Google video model, Kling, Hunyuan (official route), Fish Audio, ElevenLabs; voice consent records; generation tasks from shot list; cost settle from real usage.
- **Exit:** one short pilot production end to end within budget, with provenance, rights and QC records.

### L6/L7 — Tool Intelligence & governed distribution
- Provider capability matrix, change detection, adapter tests with approved test budgets, routing recommendations (never silent reordering), distribution to all studios with rollback.

### M6 — Trailer, Campaign & specialist studios
- SITE on real assets (timecoded moments, spoiler policy enforced and visible, audio tracks, versioned cuts, technical QC, exports), Campaign Manager with real scheduling recommendations, documentary and real-estate truth tooling, cartoon canon, subtitles/localisation (SRT/VTT/ASS export, CPS checks), ad-insertion planning.
- **Exit:** approved trailer delivered with source manifest and rights evidence; publication only marked after a verified platform response.

### M7 — Autonomy & scale
- Multi-project coordinator, resource scheduler, analytics from real platform data, load test (100+ characters, concurrent projects).

### M8 / L8 — Production hardening
- Backups and restore drill, monitoring and alerts, incident runbooks, security review and penetration test, deployment pipeline with rollback, 24/7 learning resilience.

---

## 25. Engineering complexity, dependencies and owner decisions

| Milestone | Complexity | Depends on |
|---|---|---|
| M1 Secure foundation | High | Decisions D1–D3 |
| L1 Brain foundation | Medium–High | M1 schema, embedding provider (D5) |
| M2 Shared platform | High | M1, storage/hosting (D2) |
| L2 Feed the Brain | High | M2 uploads + queue, OCR/transcription (D5) |
| M3 Scripting v2 | High | M1, L1 |
| L3 Discovery | Medium | M2 queue, source allowlist (D6) |
| M4 Clipping | High | M2 media pipeline, transcription |
| L4/L5 Skills + Eval | High | L1, L2 |
| M5 Providers + pilot | High | Provider verification (D4), budget (D7) |
| M6 Trailer/specialist | Very high | M3, M4, M5 |
| M7, M8 | High | All above |

I am not giving calendar dates: per the blueprint, dates need confirmed people, provider access and budget.

### Product Owner decisions needed before M1

- **D1 Authentication:** self-hosted Better Auth on Postgres (recommended) or a managed provider (Clerk / Firebase Auth)?
- **D2 Hosting:** stay on Google Cloud (Cloud Run + Cloud SQL Postgres + Cloud Storage — recommended, matches the AI Studio export) or another platform?
- **D3 Stack confirmation:** PostgreSQL + Drizzle + pgvector + pg-boss + FFmpeg workers, keeping React/Vite/Express.
- **D4 Provider verification:** who contacts VideoGrid.ai and confirms Flow/Google video access, Kling, Hunyuan route, Fish Audio and ElevenLabs commercial terms?
- **D5 AI services for learning:** embeddings, OCR and transcription providers (each a paid service).
- **D6 Learning source policy:** initial allowlist of domains/feeds and the Class A auto-apply policy.
- **D7 Budgets:** monthly caps for development testing, the learning system, and the first pilot.
- **D8 Scripting honesty fixes:** approve relabelling the viral score and removing hard-coded "projected lift" percentages.
- **D9 Users:** how many people and which roles in the first workspace?

---

### Sources (external facts, checked 10 Dec 2026)

- [Gemini API video generation docs](https://ai.google.dev/gemini-api/docs/video?hl=tr) · [Veo 3.1 and Flow (Google blog)](https://blog.google/technology/ai/veo-updates-flow/) · [Flow FAQ](https://labs.google/fx/en-gb/tools/flow/faq) · [Gemini API models](https://ai.google.dev/gemini-api/docs/models)
- [Kling AI API pricing (official)](https://kling.ai/explore/klingai_api_pricing) · [Kling pricing overview (third party)](https://eesel.ai/blog/kling-ai-pricing)
- [Tencent HunyuanVideo open-source coverage](https://www.deeplearning.ai/the-batch/tencent-releases-hunyuanvideo-an-open-source-model-rivaling-commercial-video-generators) · [HunyuanVideo 1.5 package](https://pypi.org/project/hyvideo-fork/)
- [Fish Audio API docs](https://docs.fish.audio/api-reference/introduction) · [Fish Audio TTS guide](https://docs.fish.audio/developer-guide/core-features/text-to-speech)
- VideoGrid.ai: no official developer documentation found in search.
