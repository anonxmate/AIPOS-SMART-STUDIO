# ADR 0008 — Owner decisions after blueprint v3.0

- **Status:** Accepted (Product Owner, 15 Dec 2026). Settles points left open in ADR 0007 and changes ADR 0003 for the test phase.

## Product direction, in the Owner's terms

AIPOS is a **faceless channel studio**. It should be realistic and work the way real film, video and music productions work, with smarter features on top. When scope is unclear, choose what moves one faceless production from idea to approved export.

## Decisions

| Topic | Decision |
|---|---|
| First video provider | **Google Flow.** It has no public API that we could find (audit §13), so it is a supervised manual step: AIPOS prepares the shot and prompt, a person generates it in Flow, and the result comes back through project file upload. Google's official video API stays a later option that needs its own approval and budget. |
| Second video provider | **VidoGrid.ai** is the correct name; "VideoGrid.ai" was a mistake. Still a mock until its terms, access and a real test are verified. |
| Hosting while testing | **Vercel and Supabase.** This names the platform only: creating accounts, spending and deploying each still need approval. |
| Division 03 | **Music Entertainment.** Decided by the engineering side at the Owner's request ("do what's best"). Division 03 was empty, and music is a core production business beside 01 (Media Production) and 04 (Clipping). If the original Division 03 title turns up, revisit this. |
| Division 26 | **Global Intelligence is a Core Brain capability**, not a separate division build. It adds market and geographic signals to the same knowledge lifecycle. Also decided at the Owner's request. |
| Divisions 24, 25, 27 | Unchanged: paused, paused, deferred. |

## What Vercel and Supabase mean for the code

Limits read from the official documentation on 15 December 2026.

| Fact | Effect on AIPOS today |
|---|---|
| Vercel can run several copies of the server as demand grows | **Blocker.** The server keeps the workspace, the save queue and the workspace version in the memory of one process. With two copies, people would see old data and could overwrite each other's edits. The database has to become the shared truth first. **Fixed 16 Dec 2026:** servers check a version in the database before each request, and a save is refused if another server saved first. |
| A request body is limited to 4.5 MB by default | **Blocker for files.** Uploads now go through our server. On Vercel the browser must send files straight to Supabase Storage with a signed link. |
| The server's disk does not keep files | Same fix: Supabase Storage behind the existing `FileStorage` interface. **Built 16 Dec 2026**, not yet run against a real Supabase project. |
| A function runs for at most 5 minutes on the Hobby plan | Rendering and other long jobs need a worker elsewhere (Stage 2). |
| Supabase's pooled connection for serverless does not support prepared statements | A connection setting to check when connecting. |
| Supabase Storage on the Free plan takes files up to 50 MB | Our 200 MB limit must drop to 50 MB there, or use the Pro plan. |

**`TRUST_PROXY_HOPS` must match the host.** The Vercel build sets it to 1. At 0 behind a proxy, every visitor appears to have the proxy's address, so all of them share one sign-in limit. Too high, and a visitor can make up an address and escape the limit.

When this version is first deployed over an older one, stop the old servers first: they do not move the version, so new servers would not notice their changes.

**Before the database moves to Supabase:** Supabase can serve tables in the `public` schema through its own web API. Ours hold accounts and password hashes, and only the AIPOS server may reach them. Turn that API off for the project, or enable row-level security on every table with no policies, and check from outside that the tables cannot be read. Migration 0008 enables row-level security on every table; a test fails if a new table lacks it. The API must still be turned off.

Supabase provides PostgreSQL, so the schema, migrations and Better Auth stay. Supabase's own sign-in product is not needed.

## Required later: Cloudflare R2, Neon and Redis

The Owner confirmed on 16 December 2026 that these three, from blueprint v3.0 §32, are requirements for after the test phase. They replace the Google Cloud services ADR 0003 named for files, database and queue.

| Service | Replaces | What has to change | When |
|---|---|---|---|
| **Cloudflare R2** | Supabase Storage | One more class behind `DirectFileStorage`: R2 has the same kind of signed upload and download links. Stored files must be copied across. | When file volume or download cost outgrows Supabase |
| **Neon** | Supabase's PostgreSQL | The connection address and a data move. No code depends on Supabase's database. | When backup, branching or scale needs it |
| **Redis** | The request counts in PostgreSQL (`server/limits/requestCounter.ts`), and possibly the job queue | Limits are shared already, so Redis only takes load off the database: one more store behind the same file. For jobs, compare Redis with BullMQ against pg-boss when Stage 2 is designed. | Limits when request counting shows up as database load; jobs in Stage 2 |

To keep these moves cheap: no Supabase-only features in the code. Supabase is used as plain PostgreSQL and as file storage behind our own interface. Long media work still needs an always-on worker, and where it runs is decided in Stage 2.

## Still open

- Whether the first release serves one organisation or also separate clients. Until decided, build for one organisation and keep `workspace_id` on every record, so neither choice is closed off.
- The first episode's topic and spending limit, needed before Stage 3.
