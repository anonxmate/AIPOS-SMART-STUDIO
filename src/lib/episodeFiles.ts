import type { AssetRecord, ScriptPackage, ShotRecord } from '../types/aipos';

/** The files a person takes to a voice tool or an editor. Made in the browser, from what is on screen. */

const WORDS_PER_SECOND = 2.5; // an unhurried narrator, about 150 words a minute
const CAPTION_WORDS = 10;

/** A shot's line, split into who says it and what they say. */
export function lineOf(shot: ShotRecord): { speaker: string; text: string } {
  const at = shot.dialogue.indexOf(': ');
  return at < 0 ? { speaker: '', text: shot.dialogue } : { speaker: shot.dialogue.slice(0, at), text: shot.dialogue.slice(at + 2) };
}

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

/** Roughly how long the words take to say. */
export const speechSeconds = (text: string): number => Math.ceil(wordsOf(text).length / WORDS_PER_SECOND);

/** The words to record, in order. Speakers are named only when there is more than one, so a voice tool does not read the name out. */
export function narrationText(shots: readonly ShotRecord[]): string {
  const lines = shots.map(lineOf).filter((l) => l.text);
  const manySpeakers = new Set(lines.map((l) => l.speaker)).size > 1;
  return lines.map((l) => (manySpeakers ? `[${l.speaker}]\n${l.text}` : l.text)).join('\n\n');
}

/** Each shot's approved video, named so the files sort in shot order. */
export function takeFiles(shots: readonly ShotRecord[], assets: readonly AssetRecord[]) {
  return shots.flatMap((shot) => {
    const take = shot.takes.find((t) => t.status === 'approved');
    const asset = assets.find((a) => a.id === take?.assetId);
    if (!asset) return [];
    const heading = shot.sceneHeading.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50);
    return [{ shotId: shot.id, name: `${String(shot.number).padStart(3, '0')}-${heading}.${asset.format.toLowerCase()}`, asset }];
  });
}

/** The order to edit in: each shot's approved video and its line. */
export function editList(script: ScriptPackage, shots: readonly ShotRecord[], voices: readonly AssetRecord[], assets: readonly AssetRecord[]): string {
  const files = takeFiles(shots, assets);
  const lines = [`Edit list: ${script.title} (script ${script.version})`, ''];
  for (const shot of shots) {
    const file = files.find((f) => f.shotId === shot.id);
    lines.push(`${String(shot.number).padStart(3, '0')}  ${shot.sceneHeading}  (${shot.durationSec}s, ${shot.aspectRatio})`);
    lines.push(`    Video: ${file ? `${file.name} (uploaded as ${file.asset.name})` : 'no approved take yet'}`);
    if (shot.dialogue) lines.push(`    Line: ${shot.dialogue} (about ${speechSeconds(lineOf(shot).text)}s to say)`);
    lines.push('');
  }
  lines.push('Voice tracks:', ...(voices.length > 0 ? voices.map((v) => `    ${v.name}`) : ['    none yet']));
  return lines.join('\n');
}

function srtTime(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const part = (value: number, size = 2) => String(value).padStart(size, '0');
  return `${part(Math.floor(ms / 3_600_000))}:${part(Math.floor(ms / 60_000) % 60)}:${part(Math.floor(ms / 1000) % 60)},${part(ms % 1000, 3)}`;
}

/** Captions in SubRip form. A shot lasts its planned length, or as long as its line takes to say if that is longer. */
export function captionsDraft(shots: readonly ShotRecord[]): string {
  const captions: string[] = [];
  let shotStart = 0;
  for (const shot of shots) {
    const words = wordsOf(lineOf(shot).text);
    for (let i = 0; i < words.length; i += CAPTION_WORDS) {
      const from = shotStart + i / WORDS_PER_SECOND;
      const to = shotStart + Math.min(i + CAPTION_WORDS, words.length) / WORDS_PER_SECOND;
      captions.push(`${captions.length + 1}\n${srtTime(from)} --> ${srtTime(to)}\n${words.slice(i, i + CAPTION_WORDS).join(' ')}\n`);
    }
    shotStart += Math.max(shot.durationSec, speechSeconds(words.join(' ')));
  }
  return captions.join('\n');
}
