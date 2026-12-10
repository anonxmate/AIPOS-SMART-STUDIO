import { z } from 'zod';

/**
 * Runtime contract for the preserved Gemini script-generation output.
 *
 * Mirrors `ScriptGenerationOutput` in `server/services/geminiService.ts` and the
 * Gemini `responseSchema` at geminiService.ts:541-617 field for field. ADR 0005:
 * this shape is frozen by golden fixtures; extend it, never silently change it.
 *
 * Not yet wired into the request path (that is an M3 step); today it guards the
 * golden-fixture regression tests.
 */

export const SCRIPT_CONTEXT_TAGS = ['dialogue', 'narration', 'evidence_quote'] as const;

const nonEmpty = z.string().trim().min(1);

export const scriptBeatSchema = z.object({
  act: nonEmpty,
  beat: nonEmpty,
  directorNote: nonEmpty,
});

export const scriptSceneSchema = z.object({
  sceneHeading: nonEmpty,
  visualOrDirectionCue: nonEmpty,
  videoGenerationPrompt: nonEmpty,
  voiceoverDirection: nonEmpty,
  speakerOrCharacter: nonEmpty,
  dialogueOrNarration: nonEmpty,
  continuityOrFactNote: nonEmpty,
  contextTag: z.enum(SCRIPT_CONTEXT_TAGS),
});

export const scriptGenerationOutputSchema = z.object({
  logline: nonEmpty,
  treatmentSummary: nonEmpty,
  ideaHooks: z.array(nonEmpty).min(1),
  alternateTitles: z.array(nonEmpty).min(1),
  beatSheet: z.array(scriptBeatSchema).min(1),
  scenes: z.array(scriptSceneSchema).min(1),
  packagingDraft: z.object({
    thumbnailConcept: nonEmpty,
    descriptionSummary: nonEmpty,
    tags: z.array(nonEmpty),
  }),
  researchDossier: z.object({
    researchInsights: z.array(nonEmpty),
    brainKnowledgeApplied: z.array(nonEmpty),
    verificationChecklist: z.array(nonEmpty),
  }),
  guardrailCompliance: nonEmpty,
});

export type ScriptGenerationOutputContract = z.infer<typeof scriptGenerationOutputSchema>;
