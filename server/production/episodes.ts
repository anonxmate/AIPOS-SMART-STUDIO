import crypto from 'node:crypto';
import type {
  AssetRecord,
  EditTool,
  EpisodeCut,
  EpisodeRecord,
  ScriptPackage,
  ShotRecord,
  VoiceTool,
} from '../../src/types/aipos.ts';
import type { Refusal, TakeReview } from './shots.ts';

/**
 * Rules for finishing an episode (blueprint v3.0, first media slice). Voice and editing tools are not
 * connected: a person makes the voice track and the edited cut elsewhere and uploads them. A cut is only
 * a candidate until someone approves it, and an approved cut is the episode's export. These functions
 * never change what they are given.
 */

export function newEpisode(pkg: ScriptPackage): EpisodeRecord {
  return {
    id: `epi-${crypto.randomUUID()}`,
    projectId: pkg.projectId,
    scriptPackageId: pkg.id,
    voiceTracks: [],
    cuts: [],
    updatedAt: new Date().toISOString(),
  };
}

const usedAssetIds = (episodes: readonly EpisodeRecord[], shots: readonly ShotRecord[]) =>
  new Set([
    ...episodes.flatMap((e) => [...e.voiceTracks.map((v) => v.assetId), ...e.cuts.map((c) => c.assetId)]),
    ...shots.flatMap((s) => s.takes.map((t) => t.assetId)),
  ]);

/** The asset may be used if it is an uploaded file of this project, of the given type, used nowhere else. */
function assetRefusal(
  episode: EpisodeRecord,
  asset: AssetRecord | undefined,
  type: AssetRecord['type'],
  used: Set<string>
): Refusal | undefined {
  if (!asset || asset.projectId !== episode.projectId || !asset.sha256) return { error: 'Upload the file to this project first.' };
  if (asset.type !== type) return { error: type === 'audio' ? 'A voice track must be an audio file.' : 'A cut must be a video file.' };
  if (used.has(asset.id)) return { error: 'This file is already recorded in a shot or an episode.' };
  return undefined;
}

export function withVoiceTrack(
  episode: EpisodeRecord,
  context: { episodes: readonly EpisodeRecord[]; shots: readonly ShotRecord[] },
  asset: AssetRecord | undefined,
  input: { tool: VoiceTool; addedBy: string }
): EpisodeRecord | Refusal {
  const refusal = assetRefusal(episode, asset, 'audio', usedAssetIds(context.episodes, context.shots));
  if (refusal) return refusal;
  const now = new Date().toISOString();
  const track = { id: `voc-${crypto.randomUUID()}`, assetId: asset!.id, tool: input.tool, addedBy: input.addedBy, addedAt: now };
  return { ...episode, voiceTracks: [...episode.voiceTracks, track], updatedAt: now };
}

/** Sets a voice track aside, or brings it back. Cuts already added keep the tracks they were made with. */
export function withVoiceTrackUse(episode: EpisodeRecord, trackId: string, inUse: boolean): EpisodeRecord | Refusal {
  if (!episode.voiceTracks.some((v) => v.id === trackId)) return { error: 'Voice track not found.' };
  const voiceTracks = episode.voiceTracks.map((v) => (v.id === trackId ? { ...v, setAside: !inUse } : v));
  return { ...episode, voiceTracks, updatedAt: new Date().toISOString() };
}

/** The approved take of every shot of the script, or the shots that still have none. */
export function approvedTakes(shots: readonly ShotRecord[]): { takeIds: string[] } | { missing: number[] } {
  const ordered = [...shots].sort((a, b) => a.number - b.number);
  const missing = ordered.filter((s) => !s.takes.some((t) => t.status === 'approved')).map((s) => s.number);
  if (missing.length > 0) return { missing };
  return { takeIds: ordered.map((s) => s.takes.find((t) => t.status === 'approved')!.id) };
}

/** Records an uploaded edit of the whole episode, with the approved takes it was made from. */
export function withNewCut(
  episode: EpisodeRecord,
  context: { episodes: readonly EpisodeRecord[]; shots: readonly ShotRecord[] },
  asset: AssetRecord | undefined,
  input: { tool: EditTool; addedBy: string }
): EpisodeRecord | Refusal {
  const ownShots = context.shots.filter((s) => s.scriptPackageId === episode.scriptPackageId);
  if (ownShots.length === 0) return { error: 'Prepare the shots of this script first.' };
  const takes = approvedTakes(ownShots);
  if ('missing' in takes) return { error: `Approve a take for every shot first. Still missing: shot ${takes.missing.join(', ')}.` };
  const refusal = assetRefusal(episode, asset, 'video', usedAssetIds(context.episodes, context.shots));
  if (refusal) return refusal;
  const now = new Date().toISOString();
  const cut: EpisodeCut = {
    id: `cut-${crypto.randomUUID()}`,
    number: episode.cuts.length + 1,
    tool: input.tool,
    assetId: asset!.id,
    shotTakeIds: takes.takeIds,
    voiceTrackIds: episode.voiceTracks.filter((v) => !v.setAside).map((v) => v.id),
    status: 'candidate',
    addedBy: input.addedBy,
    addedAt: now,
  };
  return { ...episode, cuts: [...episode.cuts, cut], updatedAt: now };
}

export function withCutReview(
  episode: EpisodeRecord,
  cutId: string,
  shots: readonly ShotRecord[],
  review: TakeReview & { reviewedBy: string }
): EpisodeRecord | Refusal {
  const cut = episode.cuts.find((c) => c.id === cutId);
  if (!cut) return { error: 'Cut not found.' };
  const approved = episode.cuts.find((c) => c.status === 'approved');
  if (review.decision === 'approved') {
    if (approved && approved.id !== cutId) return { error: `Cut ${approved.number} is already approved. Withdraw that approval first.` };
    const current = approvedTakes(shots.filter((s) => s.scriptPackageId === episode.scriptPackageId));
    const same = 'takeIds' in current && current.takeIds.join() === cut.shotTakeIds.join();
    if (!same) return { error: 'The approved takes have changed since this cut was added. Add a new cut made from them.' };
  }
  const note = review.note?.trim() || undefined;
  if (review.decision === 'rejected' && !note) return { error: 'Say what is wrong with this cut, so the next one can be better.' };
  const now = new Date().toISOString();
  const reviewed: EpisodeCut = { ...cut, status: review.decision, reviewNote: note, reviewedBy: review.reviewedBy, reviewedAt: now };
  return { ...episode, cuts: episode.cuts.map((c) => (c.id === cutId ? reviewed : c)), updatedAt: now };
}

/** An approved cut holds on to the takes it was made from: their approval cannot be withdrawn under it. */
export const takeHeldByApprovedCut = (episodes: readonly EpisodeRecord[], takeId: string): EpisodeCut | undefined =>
  episodes.flatMap((e) => e.cuts).find((c) => c.status === 'approved' && c.shotTakeIds.includes(takeId));
