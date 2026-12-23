import { describe, expect, it } from 'vitest';
import { captionsDraft, editList, narrationText, speechSeconds, takeFiles } from '../../src/lib/episodeFiles.ts';
import type { AssetRecord, ScriptPackage, ShotRecord } from '../../src/types/aipos.ts';

const shot = (number: number, dialogue: string, durationSec = 8) =>
  ({
    id: `s${number}`,
    number,
    dialogue,
    durationSec,
    aspectRatio: '16:9',
    sceneHeading: 'INT. SIGNAL BOX / NIGHT',
    takes: [{ id: `t${number}`, status: 'approved', assetId: `a${number}` }],
  }) as ShotRecord;

const asset = { id: 'a1', name: 'flow export (3).mp4', format: 'MP4' } as AssetRecord;
const words = (count: number) => Array.from({ length: count }, (_, i) => `w${i + 1}`).join(' ');

describe('episode files', () => {
  it('names speakers in the narration only when there is more than one', () => {
    expect(narrationText([shot(1, 'Narrator: Rain fell.'), shot(2, ''), shot(3, 'Narrator: Note: it stopped.')])).toBe(
      'Rain fell.\n\nNote: it stopped.'
    );
    expect(narrationText([shot(1, 'Narrator: Rain fell.'), shot(2, 'Ade: Run!')])).toBe('[Narrator]\nRain fell.\n\n[Ade]\nRun!');
  });

  it('names the approved videos so they sort in shot order, and uses those names in the edit list', () => {
    const shots = [shot(1, 'Narrator: Rain fell.'), shot(2, '')];
    expect(takeFiles(shots, [asset]).map((f) => f.name)).toEqual(['001-INT-SIGNAL-BOX-NIGHT.mp4']);

    const text = editList({ title: 'Rain', version: 'v1.0' } as ScriptPackage, shots, [], [asset]);
    expect(text).toContain('Video: 001-INT-SIGNAL-BOX-NIGHT.mp4 (uploaded as flow export (3).mp4)');
    expect(text).toContain('Video: no approved take yet');
  });

  it('starts each caption with its shot, and gives a long line the time it needs', () => {
    expect(speechSeconds(words(25))).toBe(10);

    const captions = captionsDraft([shot(1, `Narrator: ${words(25)}`), shot(2, ''), shot(3, 'Narrator: The end.')]);

    expect(captions.match(/-->/g)).toHaveLength(4);
    expect(captions).toContain('1\n00:00:00,000 --> 00:00:04,000\nw1 w2');
    expect(captions).toContain('4\n00:00:18,000 --> 00:00:18,800\nThe end.\n'); // 10 s for the long line, 8 s for the silent shot
  });
});
