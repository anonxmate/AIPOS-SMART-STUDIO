import { useEffect, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { aiposApi } from '../../lib/api';
import type { AssetRecord, ShotRecord, ShotTake } from '../../types/aipos';
import { StatusText } from '../ui/Primitives';

const MIME: Readonly<Record<string, string>> = {
  WEBM: 'video/webm',
  MKV: 'video/x-matroska',
  MP3: 'audio/mpeg',
  WAV: 'audio/wav',
  M4A: 'audio/mp4',
  FLAC: 'audio/flac',
};

const STATUS = {
  candidate: { tone: 'amber', label: 'Waiting for your review' },
  approved: { tone: 'green', label: 'Approved' },
  rejected: { tone: 'red', label: 'Rejected' },
} as const;

export const SMALL_BUTTON =
  'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#D4D4D8] bg-white px-3 text-[13px] font-medium text-[#0A0A0A] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50 dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5] dark:hover:bg-[#222222]';

/** Plays the stored file from a copy in the browser: the server only ever hands files out as downloads. */
export function MediaPlayer({ asset }: { asset: AssetRecord }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    fetch(aiposApi.projectFileUrl(asset.projectId, asset.id), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`The file could not be loaded (${res.status}).`);
        return res.arrayBuffer();
      })
      .then((bytes) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: MIME[asset.format] ?? 'video/mp4' }));
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [asset.id, asset.projectId, asset.format]);

  if (failed) {
    return (
      <p role="alert" className="mt-3 text-[13px] text-rose-700 dark:text-rose-400">
        This file cannot be played here. Download it to play it.
      </p>
    );
  }
  if (!url) return <p className="mt-3 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">Loading…</p>;
  if (asset.type === 'audio') {
    return <audio controls src={url} aria-label={asset.name} onError={() => setFailed(true)} className="mt-3 w-full max-w-xl" />;
  }
  return <video controls src={url} onError={() => setFailed(true)} className="mt-3 max-h-[420px] w-full bg-black" />;
}

/** A take of a shot, or a cut of the whole episode: both are reviewed the same way. */
type ReviewItem = Pick<ShotTake, 'id' | 'number' | 'status' | 'addedBy' | 'addedAt' | 'reviewNote' | 'creditsUsed'> & {
  tool: string;
  prompt?: string;
};

type TakeRowProps = {
  noun?: 'Take' | 'Cut';
  /** The shot's prompt now, to show when a take was made from an earlier one. */
  currentPrompt?: string;
  take: ReviewItem;
  asset: AssetRecord | undefined;
  onReview: (takeId: string, decision: ShotTake['status'], note?: string) => Promise<void>;
};

export function TakeRow({ noun = 'Take', currentPrompt, take, asset, onReview }: TakeRowProps) {
  const [watching, setWatching] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const review = async (decision: ShotTake['status'], reason?: string) => {
    setBusy(true);
    await onReview(take.id, decision, reason);
    setBusy(false);
    setRejecting(false);
    setNote('');
  };

  const noteId = `note-${take.id}`;
  return (
    <li className="border-t border-[#E4E4E7] py-4 dark:border-[#2A2A2A]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h4 className="text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{noun} {take.number}</h4>
        <StatusText tone={STATUS[take.status].tone} label={STATUS[take.status].label} />
      </div>
      <p className="mt-1 text-[13px] break-words text-[#52525B] dark:text-[#A1A1AA]">
        {take.tool}, added by {take.addedBy} on {new Date(take.addedAt).toLocaleDateString()}
        {take.creditsUsed !== undefined && `, ${take.creditsUsed} credits`}
        {asset && `, ${asset.name} (${asset.durationOrSize})`}
      </p>
      {take.reviewNote && <p className="mt-1 text-[13px] text-[#0A0A0A] dark:text-slate-200">Note: {take.reviewNote}</p>}
      {take.prompt && currentPrompt !== undefined && take.prompt !== currentPrompt && (
        <details className="mt-1 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
          <summary className="cursor-pointer">Made from a different prompt</summary>
          <p className="mt-1 whitespace-pre-wrap">{take.prompt}</p>
        </details>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {asset && (
          <>
            <button type="button" className={SMALL_BUTTON} aria-expanded={watching} onClick={() => setWatching((on) => !on)}>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {watching ? 'Close video' : 'Watch'}
            </button>
            <a className={SMALL_BUTTON} href={aiposApi.projectFileUrl(asset.projectId, asset.id)} download>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download
            </a>
          </>
        )}
        {take.status === 'candidate' ? (
          <>
            <button type="button" className={SMALL_BUTTON} disabled={busy} onClick={() => review('approved')}>
              Approve
            </button>
            <button type="button" className={SMALL_BUTTON} disabled={busy} aria-expanded={rejecting} onClick={() => setRejecting((on) => !on)}>
              Reject
            </button>
          </>
        ) : (
          <button type="button" className={SMALL_BUTTON} disabled={busy} onClick={() => review('candidate')}>
            {take.status === 'approved' ? 'Withdraw approval' : 'Review again'}
          </button>
        )}
      </div>

      {rejecting && take.status === 'candidate' && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void review('rejected', note);
          }}
        >
          <div className="min-w-0 flex-1 basis-60">
            <label htmlFor={noteId} className="text-[13px] font-medium text-[#0A0A0A] dark:text-slate-200">
              What is wrong with it?
            </label>
            <input
              id={noteId}
              required
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#D4D4D8] bg-white px-3 text-[13px] dark:border-[#3A3A3A] dark:bg-[#1A1A1A]"
            />
          </div>
          <button type="submit" className={SMALL_BUTTON} disabled={busy || !note.trim()}>
            Reject {noun.toLowerCase()} {take.number}
          </button>
        </form>
      )}
      {watching && asset && <MediaPlayer asset={asset} />}
    </li>
  );
}

type Props = {
  shot: ShotRecord;
  assets: AssetRecord[];
  onReview: TakeRowProps['onReview'];
};

/** Every video made for a shot, newest first. Nothing here can be deleted or replaced. */
export function ShotTakes({ shot, assets, onReview }: Props) {
  if (shot.takes.length === 0) {
    return <p className="text-[13px] text-[#52525B] dark:text-[#A1A1AA]">No video yet.</p>;
  }
  return (
    <ol>
      {[...shot.takes].reverse().map((take) => (
        <TakeRow key={take.id} currentPrompt={shot.prompt} take={take} asset={assets.find((a) => a.id === take.assetId)} onReview={onReview} />
      ))}
    </ol>
  );
}
