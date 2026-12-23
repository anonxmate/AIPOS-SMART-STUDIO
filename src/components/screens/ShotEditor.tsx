import { useState, type ChangeEvent } from 'react';
import { Copy, ExternalLink, Upload } from 'lucide-react';
import { UPLOAD_TYPES } from '../../lib/uploadTypes';
import { VIDEO_TOOLS, type AssetRecord, type ShotRecord, type ShotTake, type VideoTool } from '../../types/aipos';
import { lineOf, speechSeconds } from '../../lib/episodeFiles';
import { ShotTakes } from './ShotTakes';

const FLOW_URL = 'https://flow.google.com/';
const VIDEO_FILES = Object.entries(UPLOAD_TYPES)
  .filter(([, type]) => type === 'video')
  .map(([ext]) => `.${ext}`)
  .join(',');

const FIELD =
  'mt-1 h-9 rounded-md border border-[#D4D4D8] bg-white px-2 text-[13px] text-[#0A0A0A] disabled:opacity-60 dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]';
const LABEL = 'block text-[13px] font-medium text-[#0A0A0A] dark:text-slate-200';
const PRIMARY =
  'inline-flex min-h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3 text-[13px] font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50 dark:bg-blue-600';
const STEP = 'text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]';
const HINT = 'text-[13px] text-[#52525B] dark:text-[#A1A1AA]';

export type ShotPlan = Pick<ShotRecord, 'prompt' | 'durationSec' | 'aspectRatio'>;

export type ShotEditorProps = {
  shot: ShotRecord;
  assets: AssetRecord[];
  /** This and onAddTake answer whether it worked; the caller shows the message. */
  onSavePlan: (shotId: string, plan: ShotPlan) => Promise<boolean>;
  onAddTake: (shot: ShotRecord, file: File, tool: VideoTool, creditsUsed?: number) => Promise<boolean>;
  onReview: (shotId: string, takeId: string, decision: ShotTake['status'], note?: string) => Promise<void>;
};

/** One shot: its prompt, the way out to the video tool, and the takes that came back. */
export function ShotEditor({ shot, assets, onSavePlan, onAddTake, onReview }: ShotEditorProps) {
  const [plan, setPlan] = useState<ShotPlan>({ prompt: shot.prompt, durationSec: shot.durationSec, aspectRatio: shot.aspectRatio });
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [tool, setTool] = useState<VideoTool>(VIDEO_TOOLS[0]);
  const [credits, setCredits] = useState('');
  const [busy, setBusy] = useState<'saving' | 'uploading' | null>(null);

  const lineSeconds = speechSeconds(lineOf(shot).text);
  const locked = shot.takes.some((t) => t.status === 'approved');
  const changed = plan.prompt !== shot.prompt || plan.durationSec !== shot.durationSec || plan.aspectRatio !== shot.aspectRatio;
  const id = (name: string) => `${name}-${shot.id}`;

  const change = (next: Partial<ShotPlan>) => {
    setPlan((current) => ({ ...current, ...next }));
    setCopyState('idle');
  };

  /** Saves first, so the prompt recorded with a take is always the one that was copied. */
  const copyPrompt = async () => {
    if (changed) {
      setBusy('saving');
      const saved = await onSavePlan(shot.id, plan);
      setBusy(null);
      if (!saved) return;
    }
    try {
      await navigator.clipboard.writeText(plan.prompt);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  const addTake = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setBusy('uploading');
    const added = await onAddTake(shot, file, tool, credits === '' ? undefined : Number(credits));
    input.value = ''; // so the same file can be chosen again
    if (added) setCredits('');
    setBusy(null);
  };

  return (
    <div className="space-y-7 pb-6">
      <div className={`leading-relaxed ${HINT}`}>
        <p>{shot.direction}</p>
        {shot.dialogue && <p className="mt-1 italic">{shot.dialogue}</p>}
        {lineSeconds > plan.durationSec && (
          <p className="mt-1 text-amber-700 dark:text-amber-400">
            This line takes about {lineSeconds} seconds to say, and the shot is {plan.durationSec}. Make the shot longer, or plan to slow or
            extend it in the edit.
          </p>
        )}
      </div>

      <div>
        <h3 className={STEP}>1. Check and copy the prompt</h3>
        <label htmlFor={id('prompt')} className={`mt-3 ${LABEL}`}>
          Prompt
        </label>
        <textarea
          id={id('prompt')}
          rows={7}
          maxLength={5000}
          disabled={locked}
          value={plan.prompt}
          onChange={(e) => change({ prompt: e.target.value })}
          className="mt-1 w-full rounded-md border border-[#D4D4D8] bg-white p-3 text-[14px] leading-relaxed text-[#0A0A0A] disabled:opacity-70 dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
        />
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={id('seconds')} className={LABEL}>
              Seconds
            </label>
            <input
              id={id('seconds')}
              type="number"
              min={1}
              max={60}
              disabled={locked}
              value={plan.durationSec}
              onChange={(e) => change({ durationSec: Number(e.target.value) })}
              className={`w-20 ${FIELD}`}
            />
          </div>
          <div>
            <label htmlFor={id('format')} className={LABEL}>
              Format
            </label>
            <select
              id={id('format')}
              disabled={locked}
              value={plan.aspectRatio}
              onChange={(e) => change({ aspectRatio: e.target.value === '9:16' ? '9:16' : '16:9' })}
              className={FIELD}
            >
              <option value="16:9">Wide, 16:9</option>
              <option value="9:16">Tall, 9:16</option>
            </select>
          </div>
          <button type="button" className={PRIMARY} disabled={busy !== null} onClick={copyPrompt}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {changed ? 'Save and copy prompt' : 'Copy prompt'}
          </button>
          <span role="status" className={`pb-2 ${HINT}`}>
            {copyState === 'copied' && 'Copied. '}
            {copyState === 'failed' && 'Could not copy. Select the text and copy it yourself. '}
            {locked && 'Locked while a take is approved.'}
          </span>
        </div>
      </div>

      <div>
        <h3 className={STEP}>2. Make the video</h3>
        <p className={`mt-1 max-w-2xl ${HINT}`}>
          Paste the prompt into Google Flow with your own account, choose the same length and format, and download the result. AIPOS
          does not sign in there or spend your credits.
        </p>
        <a
          href={FLOW_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-blue-700 hover:underline dark:text-blue-400"
        >
          Open Google Flow
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div>
        <h3 className={STEP}>3. Add it here and review it</h3>
        <div className="mt-3 mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={id('tool')} className={LABEL}>
              Made with
            </label>
            <select
              id={id('tool')}
              value={tool}
              onChange={(e) => setTool(VIDEO_TOOLS.find((t) => t === e.target.value) ?? VIDEO_TOOLS[0])}
              className={FIELD}
            >
              {VIDEO_TOOLS.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={id('credits')} className={LABEL}>
              Credits used (optional)
            </label>
            <input
              id={id('credits')}
              type="number"
              min={0}
              value={credits}
              onChange={(e) => setCredits(e.target.value)}
              className={`w-28 ${FIELD}`}
            />
          </div>
          <label
            className={`${PRIMARY} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Add video
            <input type="file" className="sr-only" accept={VIDEO_FILES} disabled={busy !== null || changed} onChange={addTake} />
          </label>
          <span role="status" className={`pb-2 ${HINT}`}>
            {busy === 'uploading' && 'Uploading…'}
            {busy === null && changed && 'Save the prompt first.'}
          </span>
        </div>
        <ShotTakes shot={shot} assets={assets} onReview={(takeId, decision, note) => onReview(shot.id, takeId, decision, note)} />
      </div>
    </div>
  );
}
