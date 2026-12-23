import { z } from 'zod';
import { UPLOAD_TYPES } from '../../src/lib/uploadTypes.ts';
import { EDIT_TOOLS, VIDEO_TOOLS, VOICE_TOOLS } from '../../src/types/aipos.ts';

/**
 * Request-body contracts for every write route in server/routes/api.ts (M1: "Zod validation on
 * every route"). They check shape, type, allowed values and size. Handlers keep their own
 * friendly minimum-length messages and defaults, so optional fields stay optional here.
 * Unknown keys are dropped.
 */

const text = (max: number) => z.string().max(max, `Must be at most ${max} characters.`);
/** Optional fields also accept null: the screens send null for unset values and handlers apply defaults. */
const optionalText = (max: number) => text(max).nullish();
const id = z.string().trim().min(1).max(100);
/** Optional ids may be empty ("none selected"); handlers fall back to a default. */
const optionalId = z.string().trim().max(100).nullish();
const idList = z.array(id).max(200);
const shortList = (max: number, itemMax = 120) => z.array(text(itemMax)).max(max);

/** Routes whose identity is in the URL and that take no body. */
export const emptyBody = z.object({});

export const fileExtension = (name: string) => name.slice(name.lastIndexOf('.') + 1).toLowerCase();

export const uploadFileName = z
  .string()
  .trim()
  .min(1)
  .max(150)
  // No control characters, path separators, characters Windows forbids, or text-direction marks,
  // which can make "gpj.exe" read as "exe.jpg".
  .regex(/^[^\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069/\\:*?"<>|]+$/, 'This file name has characters that are not allowed.')
  .refine((name) => name.includes('.') && Object.hasOwn(UPLOAD_TYPES, fileExtension(name)), 'This file type is not accepted.');

export const startUploadBody = z.object({ name: uploadFileName, sizeBytes: z.number().int().positive() });
export const completeUploadBody = z.object({ ticket: z.string().min(1).max(2000) });

export const productionVertical = z.enum(['movie', 'documentary', 'cartoon', 'real-estate', 'faceless']);
const lengthCategory = z.enum(['short', 'medium', 'long']);
const aiMode = z.enum(['demo', 'gemini']);

export const createProjectBody = z.object({
  title: optionalText(1000),
  division: z.enum(['production', 'clipping']),
  vertical: z.enum(['movie', 'documentary', 'cartoon', 'real-estate', 'faceless', 'universal-clipping']),
  genreOrCategory: optionalText(1000),
  format: optionalText(1000),
  budgetCapUsd: z.number().finite().min(0).max(10_000_000).nullish(),
  summary: optionalText(2000),
});

export const projectControlBody = z.object({
  status: z.enum(['running', 'queued', 'paused', 'blocked', 'completed', 'cancelled']).nullish(),
  priority: z.enum(['high', 'normal', 'low']).nullish(),
});

export const enabledBody = z.object({ enabled: z.boolean() });

export const scriptSuggestBody = z.object({
  vertical: productionVertical.nullish(),
  genreOrStyle: optionalText(200),
  lengthCategory: lengthCategory.nullish(),
  durationSeconds: z.number().finite().min(0).max(10_800).nullish(),
});

export const scriptGenerateBody = z.object({
  projectId: optionalId,
  vertical: z.enum(productionVertical.options, {
    message: 'Vertical must be movie, documentary, cartoon, real-estate, or faceless.',
  }),
  title: optionalText(1000),
  genreOrStyle: optionalText(1000),
  format: optionalText(1000),
  tone: optionalText(1000),
  targetLength: optionalText(1000),
  lengthCategory: lengthCategory.nullish(),
  durationSeconds: z.number().finite().min(0).max(10_800).nullish(),
  flavoursApplied: shortList(20, 80).nullish(),
  sparkPrompt: optionalText(20_000),
  leadAgentTeam: optionalText(1000),
  providerId: z.enum(['demo', 'gemini', 'openai', 'anthropic', 'custom']).nullish(),
  mode: aiMode.nullish(),
});

export const writtenScriptBody = z.object({ projectId: id, text: text(100_000) });
export const scriptTextBody = writtenScriptBody.pick({ text: true });

export const fineTuneBody = z.object({
  acceptedSuggestionIds: idList.nullish(),
  customNote: optionalText(2000),
  approveAsIs: z.boolean().nullish(),
});

export const toggleSavingBody = z.object({ savingId: id });

export const manualSceneBody = z.object({
  projectId: optionalId,
  sceneHeading: optionalText(300),
  speakerOrCharacter: optionalText(200),
  dialogueOrNarration: optionalText(5000),
  visualOrDirectionCue: optionalText(1000),
  videoGenerationPrompt: optionalText(1000),
  contextTag: z.enum(['dialogue', 'narration', 'evidence_quote']).nullish(),
});

export const brainFeedBody = z.object({
  title: optionalText(300),
  inputType: z.enum(['text', 'url', 'file']),
  rawReference: optionalText(1000),
  content: optionalText(50_000),
  mode: aiMode.nullish(),
});

export const proposalDecisionBody = z.object({
  decision: z.enum(['approved', 'rejected', 'returned', 'awaiting_approval']),
  note: optionalText(1000),
});

export const distributionBody = z.object({
  targetDivisions: z.array(z.enum(['Production Studio', 'Clipping Studio', 'Shared Services'])).max(3),
  targetEngines: shortList(30, 120),
  scope: z.enum(['Global Brain', 'Production Only', 'Clipping Only', 'Project-Scoped']).nullish(),
  targetProjectIds: idList.nullish(),
});

export const libraryStatusBody = z.object({
  status: z.enum(['approved_active', 'superseded', 'retired']),
  reason: optionalText(1000),
});

export const skillPlanBody = z.object({
  skillName: optionalText(300),
  targetDivision: z.enum(['Production Studio', 'Clipping Studio', 'Both Divisions']).nullish(),
  targetEngines: shortList(30, 120).nullish(),
  objective: optionalText(2000),
  evaluationMetrics: shortList(30, 200).nullish(),
});

export const clipAnalyzeBody = z.object({
  projectId: optionalId,
  title: optionalText(300),
  category: optionalText(1000),
  transcriptText: optionalText(100_000),
  mode: aiMode.nullish(),
});

export const clipDecisionBody = z.object({
  status: z.enum(['pending_review', 'approved', 'corrections_requested', 'held_rights']),
  selectedHookId: optionalId,
  reviewerNote: optionalText(1000),
});

export const taskControlBody = z.object({ action: z.enum(['pause', 'resume', 'retry', 'cancel']) });

export const rightsDecisionBody = z.object({
  riskState: z.enum(['Green', 'Amber', 'Red']),
  publicationHeld: z.boolean().nullish(),
  notes: optionalText(1000),
});

export const approvalDecisionBody = z.object({ decision: z.enum(['approved', 'rejected', 'pending']) });

export const prepareShotsBody = z.object({ aspectRatio: z.enum(['16:9', '9:16']).optional() });

export const shotPlanBody = z.object({
  prompt: z.string().trim().min(10, 'Write at least 10 characters.').max(5000),
  durationSec: z.number().int().min(1).max(60),
  aspectRatio: z.enum(['16:9', '9:16']),
});

export const shotTakeBody = z.object({
  assetId: id,
  tool: z.enum(VIDEO_TOOLS),
  creditsUsed: z.number().finite().min(0).max(1_000_000).nullish(),
});

export const takeReviewBody = z.object({
  decision: z.enum(['candidate', 'approved', 'rejected']),
  note: optionalText(1000),
});

export const voiceTrackBody = z.object({ assetId: id, tool: z.enum(VOICE_TOOLS) });

export const voiceTrackUseBody = z.object({ inUse: z.boolean() });

export const episodeCutBody = z.object({ assetId: id, tool: z.enum(EDIT_TOOLS) });

export const trailerMomentBody = z.object({ momentId: id });

export const spoilerCeilingBody = z.object({
  ceiling: z.enum(['Teaser Safe (Act 1 Only)', 'Main Trailer Ceiling (Mid-Act 2)', 'Final Push (Up to Climax Setup)']),
});

export const trailerLifecycleBody = z.object({
  nextState: z.enum([
    'Draft',
    'Moment Selection',
    'Assembly',
    'Audio Review',
    'QC',
    'Rights Review',
    'Awaiting Approval',
    'Approved',
    'Exported',
    'Delivered to Content Team',
    'Published',
  ]),
  verifiedPlatformConfirmation: z.boolean().nullish(),
});

export const campaignUpdateBody = z.object({
  status: z.enum(['planned', 'ready_for_content_team', 'awaiting_approval', 'delivered_to_content_team']).nullish(),
  approvalStatus: z.enum(['pending', 'approved', 'needs_assets']).nullish(),
  plannedDate: optionalText(40),
});

export const facelessChannelBody = z.object({
  name: optionalText(200),
  niche: optionalText(300),
  audience: optionalText(300),
  language: optionalText(120),
  brandVoice: optionalText(500),
  narratorVoice: optionalText(300),
  cadence: optionalText(200),
});

export const facelessTopicBody = z.object({
  channelId: optionalId,
  projectId: optionalId,
  title: optionalText(300),
  sourceEvidenceRef: optionalText(500),
  nativeFormats: z
    .array(z.enum(['YouTube Long-Form 16:9', 'YouTube Shorts 9:16', 'TikTok 9:16', 'Instagram Reels 9:16']))
    .max(4)
    .nullish(),
});

export const facelessAdvanceBody = z.object({
  nextStep: z
    .enum([
      'Topic',
      'Research',
      'Script',
      'Voice',
      'Visuals',
      'Video',
      'Edit',
      'Final-Audio Transcription',
      'Captions / Localisation',
      'QC',
      'Thumbnail',
      'SEO Metadata',
      'Approval',
      'Publishing Package',
    ])
    .nullish(),
});

export const documentarySourceBody = z.object({
  claimText: optionalText(1000),
  classification: z.enum(['Verified Fact', 'Allegation', 'Opinion', 'Hypothesis', 'Illustrative Reenactment']).nullish(),
  publisher: optionalText(300),
  sourceUrlOrFileId: optionalText(500),
  publicationOrAccessDate: optionalText(40),
  reliability: z.enum(['Primary / Official', 'Corroborated Secondary', 'Single Unverified Source']).nullish(),
  conflictingEvidenceNote: optionalText(1000),
});
