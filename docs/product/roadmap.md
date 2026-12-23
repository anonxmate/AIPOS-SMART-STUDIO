# Roadmap (blueprint v3.0 stages)

Follows blueprint v3.0 §34 (ADR 0007) and replaces the M/L order in §24 of the 10 December audit. A stage starts only with Owner approval and closes only when its exit proof exists. Security, rights, cost and honest labels apply in every stage.

| Stage | Scope | Exit proof | State |
|---|---|---|---|
| 0 | Repository audit and baseline | Owner-approved audit | Done (M0), updated 15 Dec 2026 |
| 1 | Secure platform foundation | Secure login, isolation tests, project creation, file upload with metadata, audit events, verified restore | **Active.** M1 and file upload are built. Restore and separate environments are left |
| 2 | Orchestration and provider control | A job can run, fail and resume safely, record usage and show its state. A retry never pays twice | Not started |
| 3 | First media slice | One short documentary or faceless episode, from idea to approved export | Built, waiting for its exit proof: shots and takes made by hand in Google Flow, then voice track, edit list and an approved cut, made by hand outside AIPOS. Approving the cut opens its rights review; a person's Green decision clears it for release. The first real episode is left |
| 4 | Core Brain, research, creative intelligence | Approved knowledge informs a script, with its source and version recorded | Not started; demo screens exist |
| 5 | Music Entertainment | One test song and music video package, with rights recorded | Not started |
| 6 | Clipping | One authorised source gives several rights-checked clips | Not started; text-only candidates exist |
| 7 | Distribution and growth | Approved asset delivered, or packaged for manual publishing | Not started |
| 8 | Commercial foundation | Test payment lifecycle and reconciliation | Not started |
| 9 | Growth businesses and marketplaces | Controlled pilot with verified terms | Not started |
| 10 | Education, community, customer experience | Free learning service and moderated community | Not started |
| 11 | Enterprise command and autonomous operations | Tested recommendations and safe recovery | Not started |
| Final | Proprietary AI R&D (Division 27) | Cost and quality case per model | Deferred |

## Remaining Stage 1 work, in order

1. ~~Merge M1~~ Done 15 Dec 2026.
2. ~~Project file upload behind a storage interface, on local disk.~~ Done 15 Dec 2026.
3. ~~Backup and tested restore, covering the database and files.~~ Done 16 Dec 2026. Files no record lists are reported, never deleted. Scheduled backups need the Stage 2 job runner.
4. ~~Make the database the shared truth, so more than one copy of the server can run safely.~~ Done 16 Dec 2026. Sign-in, Owner setup, invitation and upload limits are counted in the database, so they hold across servers (built 16 Dec 2026).
5. ~~Supabase Storage with direct browser uploads.~~ Built 16 Dec 2026. Needs `npm run storage:check` on a real project before it counts as working.
6. Test deployment on Vercel and Supabase, with development and test kept apart. The code is prepared (`docs/operations/test-deployment.md`); nothing is deployed. Accounts and deployment need a separate approval.

The tenant decision (ADR 0008) is needed before Stage 1 closes.

## Required after testing

Cloudflare R2 for files, Neon for the database, Redis possibly for jobs, and for shared limits when the database counter becomes a load (ADR 0008).

## How the old milestones map

| Old | New |
|---|---|
| M1 | Stage 1 |
| M2 | File storage in Stage 1, the rest in Stage 2 |
| M3, M5, trailers from M6 | Stage 3 |
| L1 to L7 | Stage 4 |
| M4 | Stage 6 |
| Campaigns from M6 | Stage 7 |
| M7 | Stage 11 |

## Parked

The Content & SEO studio, courses and auto-learner from the old prototype (`parked/brain-playbooks-content-seo`) are candidates for Stage 4 (learning) and Stage 7 (content and SEO).
