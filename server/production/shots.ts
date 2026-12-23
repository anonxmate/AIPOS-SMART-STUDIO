import crypto from 'node:crypto';
import type {
  AssetRecord,
  CharacterOrSpeaker,
  ScriptPackage,
  ScriptSceneBlock,
  ShotRecord,
  ShotTake,
  VideoTool,
} from '../../src/types/aipos.ts';

/**
 * Rules for shots and their takes (blueprint v3.0, video production). A shot comes from a scene of
 * an approved script. A take is a video made for it with an outside tool and uploaded by a person;
 * it is only a candidate until someone approves it. These functions never change what they are given.
 */

const DEFAULT_SHOT_SECONDS = 8;
const MIN_NAME_PART = 4;

export interface Refusal {
  error: string;
}

export interface TakeReview {
  decision: ShotTake['status'];
  note?: string;
}

export const isScriptApproved = (pkg: ScriptPackage): boolean =>
  pkg.viralCheck.approvalStatus === 'approved_finetuned' || pkg.viralCheck.approvalStatus === 'approved_as_is';

const approvedTake = (shot: ShotRecord) => shot.takes.find((t) => t.status === 'approved');

/** Characters the scene names by any part of their name, e.g. "INSPECTOR KOLAWOLE" for "Kolawole Adeyemi". */
function charactersIn(scene: ScriptSceneBlock, characters: readonly CharacterOrSpeaker[]): CharacterOrSpeaker[] {
  const words = new Set(
    [scene.sceneHeading, scene.speakerOrCharacter, scene.visualOrDirectionCue, scene.videoGenerationPrompt]
      .join(' ')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
  );
  return characters.filter((c) =>
    c.canonicalName
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .some((part) => part.length >= MIN_NAME_PART && words.has(part))
  );
}

/** The scene's own prompt, with the fixed look of every character in it, so each take starts the same. */
function firstPrompt(scene: ScriptSceneBlock, characters: readonly CharacterOrSpeaker[]): string {
  const looks = charactersIn(scene, characters).map((c) => `${c.canonicalName}: ${c.continuityRules}`);
  const prompt = scene.videoGenerationPrompt.trim() || scene.visualOrDirectionCue.trim();
  return looks.length === 0 ? prompt : `${prompt}\n\nKeep the same in every shot:\n${looks.join('\n')}`;
}

const sceneText = (scene: ScriptSceneBlock) => ({
  sceneHeading: scene.sceneHeading,
  direction: scene.visualOrDirectionCue,
  dialogue: scene.dialogueOrNarration ? `${scene.speakerOrCharacter}: ${scene.dialogueOrNarration}` : '',
});

/** The script's shots that came from an earlier version, with its current lines. Prompts and takes stay: a person may have edited them. */
export function shotsToUpdate(pkg: ScriptPackage, existing: readonly ShotRecord[]): ShotRecord[] {
  return existing
    .filter((s) => s.scriptPackageId === pkg.id && s.scriptVersion !== pkg.version)
    .map((shot) => {
      const scene = pkg.scenes.find((s) => s.id === shot.sceneId);
      return { ...shot, ...(scene && sceneText(scene)), scriptVersion: pkg.version, updatedAt: new Date().toISOString() };
    });
}

/** Shots for the scenes that have none yet, numbered after the script's existing ones. */
export function shotsForScript(
  pkg: ScriptPackage,
  existing: readonly ShotRecord[],
  characters: readonly CharacterOrSpeaker[],
  aspectRatio: ShotRecord['aspectRatio']
): ShotRecord[] {
  const own = existing.filter((s) => s.scriptPackageId === pkg.id);
  const covered = new Set(own.map((s) => s.sceneId));
  const lastNumber = own.reduce((max, s) => Math.max(max, s.number), 0);
  const now = new Date().toISOString();
  return pkg.scenes
    .filter((scene) => !covered.has(scene.id))
    .map((scene, index) => ({
      id: `sht-${crypto.randomUUID()}`,
      projectId: pkg.projectId,
      scriptPackageId: pkg.id,
      scriptVersion: pkg.version,
      sceneId: scene.id,
      number: lastNumber + index + 1,
      ...sceneText(scene),
      prompt: firstPrompt(scene, characters.filter((c) => c.projectId === pkg.projectId)),
      durationSec: DEFAULT_SHOT_SECONDS,
      aspectRatio,
      takes: [],
      updatedAt: now,
    }));
}

export function withShotPlan(
  shot: ShotRecord,
  plan: Pick<ShotRecord, 'prompt' | 'durationSec' | 'aspectRatio'>
): ShotRecord | Refusal {
  if (approvedTake(shot)) return { error: 'This shot has an approved take. Withdraw the approval before changing the shot.' };
  return { ...shot, ...plan, updatedAt: new Date().toISOString() };
}

/** Records an uploaded video as the next take, with the exact prompt it was made from. */
export function withNewTake(
  shot: ShotRecord,
  allShots: readonly ShotRecord[],
  asset: AssetRecord | undefined,
  input: { tool: VideoTool; creditsUsed?: number; addedBy: string }
): ShotRecord | Refusal {
  if (!asset || asset.projectId !== shot.projectId || !asset.sha256) return { error: 'Upload the video to this project first.' };
  if (asset.type !== 'video') return { error: 'A take must be a video file.' };
  if (allShots.some((s) => s.takes.some((t) => t.assetId === asset.id))) return { error: 'This video is already recorded as a take.' };
  const now = new Date().toISOString();
  const take: ShotTake = {
    id: `tke-${crypto.randomUUID()}`,
    number: shot.takes.length + 1,
    tool: input.tool,
    prompt: shot.prompt,
    assetId: asset.id,
    status: 'candidate',
    creditsUsed: input.creditsUsed,
    addedBy: input.addedBy,
    addedAt: now,
  };
  return { ...shot, takes: [...shot.takes, take], updatedAt: now };
}

export function withTakeReview(
  shot: ShotRecord,
  takeId: string,
  review: TakeReview & { reviewedBy: string }
): ShotRecord | Refusal {
  const take = shot.takes.find((t) => t.id === takeId);
  if (!take) return { error: 'Take not found.' };
  const approved = approvedTake(shot);
  if (review.decision === 'approved' && approved && approved.id !== takeId) {
    return { error: `Take ${approved.number} is already approved. Withdraw that approval first.` };
  }
  const note = review.note?.trim() || undefined;
  if (review.decision === 'rejected' && !note) return { error: 'Say what is wrong with this take, so the next one can be better.' };
  const now = new Date().toISOString();
  const reviewed: ShotTake = { ...take, status: review.decision, reviewNote: note, reviewedBy: review.reviewedBy, reviewedAt: now };
  return { ...shot, takes: shot.takes.map((t) => (t.id === takeId ? reviewed : t)), updatedAt: now };
}
