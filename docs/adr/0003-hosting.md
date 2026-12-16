# ADR 0003 — Hosting on Google Cloud

- **Status:** Accepted (Product Owner default D2, 10 Dec 2026). **Nothing is deployed until a separate release approval.** Changed for the test phase by ADR 0008: Vercel and Supabase first, then Cloudflare R2, Neon and Redis in place of the Google Cloud services below.

## Decision

| Need | Service |
|---|---|
| API and web app | Cloud Run (container) |
| Workers | Cloud Run (separate service or job) |
| Database | Cloud SQL for PostgreSQL with `pgvector` |
| Files and media | Cloud Storage, private buckets, signed URLs |
| Secrets | Secret Manager |
| Logs and metrics | Cloud Logging and Cloud Monitoring |

This matches where Google AI Studio deploys today (`.env.example` mentions Cloud Run), keeps Gemini and Google video models in the same account, and avoids a second cloud vendor.

## Consequences

- Production build compiles the server to JavaScript instead of running `tsx` in production.
- The Google AI Studio project is no longer the source of truth; Git is. UI experiments in AI Studio come back as branches and are merged by review, never by overwriting `main`.
