# ADR 0004 — Providers, budgets and learning-source policy

- **Status:** Accepted (Product Owner defaults D4–D7, 10 Dec 2026)

## Providers (D4, D5)

- Owner preference order is kept exactly: video Google → VideoGrid.ai → Kling AI → HunyuanVideo → others; voice Fish Audio → ElevenLabs.
- **Every video and voice provider stays a mock adapter** until the Product Owner supplies an account and confirms commercial terms, and an adapter passes its acceptance tests. Status per provider is tracked in `docs/providers/provider-registry.md`.
- Google Flow has no public API (audit §13); the "Google video" adapter targets the official Gemini API / Vertex AI video model. Flow remains a manual path.
- Learning services default to Google, to keep one vendor: Gemini embeddings, Gemini audio understanding for transcription, Document AI or Gemini for OCR. Each stays disabled until approved budgets exist.
- Model IDs are configuration (environment variables), never hard-coded.

## Budgets (D7)

Default caps (USD), enforced in code and changeable only by the Owner:

| Budget | Default |
|---|---|
| Paid model and provider calls during development | **$0 — every paid call needs explicit Owner approval** |
| Continuous learning system | **$0 / month (disabled)** until the Owner sets a cap |
| First pilot production | Set by the Owner at M5 |

## Learning sources (D6)

- Discovery is **allowlist-only**. The initial allowlist is limited to official documentation, API references and changelogs of providers AIPOS uses (Google AI, Anthropic, Fish Audio, ElevenLabs, Kling, Tencent Hunyuan). Additions need Owner approval.
- **Class A auto-apply is off by default.** Every knowledge or skill change waits for review until the Owner approves a Class A policy.
- Class B and C changes always need explicit approval (blueprint v1.3 §7).
