# ADR 0005 — Preserve Gemini scripting; label heuristics honestly

- **Status:** Accepted (Product Owner default D8, 10 Dec 2026)

## Decision

1. The existing script-generation prompt chain, per-vertical rules and JSON schema (`server/services/geminiService.ts:488-626`, `:986-1088`) are preserved. Golden fixtures freeze their output shape and editorial markers before any change.
2. All provider responses are validated against a Zod schema equal to today's `ScriptGenerationOutput`.
3. The "viral score" is relabelled **"Heuristic readiness check — not a prediction"**. Hard-coded "projected lift" percentages are removed or labelled as illustrative.
4. "Fine-tune" becomes a real AI rewrite that produces a **new immutable script version**; earlier versions are never overwritten.
5. Director Takeover requires an approved script version and an approved cost estimate; it never auto-approves.
6. The model is no longer asked to list "Brain knowledge applied" until real retrieval supplies it; after that the field lists real Brain references.

## Consequences

Scores shown to users will look less impressive and be more truthful. The Script Kitchen flow and screens stay the same.
