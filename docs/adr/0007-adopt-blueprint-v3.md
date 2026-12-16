# ADR 0007 — Adopt blueprint v3.0 as the project reference

- **Status:** Accepted (Product Owner, 15 Dec 2026 — "Yes, adopt v3.0")
- **Source:** `docs/specs/AIPOS_Studios_Master_Architecture_and_Implementation_Blueprint_v3.0.pdf`. The file the Owner supplied was cut off at the end. This copy has the same 39 pages with the PDF index rebuilt; replace it when a clean export is available.

## Decision

1. Blueprint v3.0 is the master reference for scope, divisions and build order. v1.0, v1.2 and v1.3 stay as history. Where they disagree, v3.0 wins.
2. Adoption does not start any work. Each stage still needs its own approval, and v3.0 describes intent, not working features.
3. ADRs 0001 to 0006 stay in force, with the points below.

## Where v3.0 and earlier decisions meet

| Topic | v3.0 says | Decision |
|---|---|---|
| Build order | Secure platform, then orchestration, then one media episode, then Core Brain | Follow v3.0. This replaces the M/L order in the 10 December audit, where Brain work (L1) ran alongside late M1. |
| Hosting, storage, queue | Vercel, Cloudflare R2, Neon, Redis + BullMQ are candidates, subject to the audit | Keep Google Cloud, PostgreSQL and pg-boss (ADR 0001, 0003). v3.0 itself says to preserve a suitable stack. |
| Vector search | Add only when retrieval quality justifies it | Start the Brain with PostgreSQL full-text search. pgvector stays the chosen tool for when it is needed. |
| Google Flow ranked first for video | Preference, not proof of access | Unchanged from ADR 0004: Flow is a supervised manual path, and the adapter targets Google's official video API. |
| HunyuanVideo.org | Independent third party, not Tencent | Treat it as such. No automation until its live terms are reviewed and the Owner approves. |
| Continuous learning | Scheduled discovery plus owner-fed material | Still disabled, $0 and allowlist-only (ADR 0004) until Stage 4 and an approved budget. |
| Status labels | Adds "Operational", plus a separate provider status list | Use them in documents now. Nothing is Operational today. Add them to the code when the first provider is connected. |
| Rights states | Adds "Expired / Revoked" | Add to the data model with the rights work in Stage 3. |

## Open, for the Product Owner

> Mostly settled the same day in ADR 0008. Only the tenant model and the pilot are still open.

Do not guess these or build on them.

- **Second video provider:** v3.0 writes "VidoGrid.ai"; earlier blueprints and the code write "VideoGrid.ai". The exact web address is needed before any account is created or connected. The code keeps the old name until then.
- **Division 03** title and scope, **Division 26** scope, and the **Music Entertainment** number.
- **Tenant model:** whether the first release serves one organisation or also isolates clients and agencies. Needed before Stage 1 closes, because it shapes the database.
- **Pilot:** the episode's topic and spending ceiling. Needed before Stage 3.

Divisions 24 and 25 stay paused, and 27 stays deferred.

## Consequences

- The gap between the code and v3.0 is recorded in `docs/audit/2026-12-15-blueprint-v3-audit-update.md`, and the build order in `docs/product/roadmap.md`.
- The prompts in v3.0's appendices are templates. They run only when the Owner asks for that session.
