import { useState, type ChangeEvent } from 'react';
import { Captions, Copy, Download, FileText, Film, Upload } from 'lucide-react';
import { aiposApi } from '../../lib/api';
import { captionsDraft, editList, narrationText, takeFiles } from '../../lib/episodeFiles';
import { zipFiles } from '../../lib/zip';
import { UPLOAD_TYPES } from '../../lib/uploadTypes';
import {
  EDIT_TOOLS,
  VOICE_TOOLS,
  type AssetRecord,
  type EditTool,
  type EpisodeRecord,
  type ScriptPackage,
  type ShotRecord,
  type RightsRecord,
  type ScreenId,
  type ShotTake,
  type VoiceTool,
} from '../../types/aipos';
import { SectionCard, StatusText } from '../ui/Primitives';
import { MediaPlayer, SMALL_BUTTON, TakeRow } from './ShotTakes';

const filesOf = (type: AssetRecord['type']) =>
  Object.entries(UPLOAD_TYPES)
    .filter(([, t]) => t === type)
    .map(([ext]) => `.${ext}`)
    .join(',');

const FIELD =
  'mt-1 h-9 rounded-md border border-[#D4D4D8] bg-white px-2 text-[13px] text-[#0A0A0A] dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]';
const LABEL = 'block text-[13px] font-medium text-[#0A0A0A] dark:text-slate-200';
const PRIMARY =
  'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md bg-blue-700 px-3 text-[13px] font-medium text-white hover:bg-blue-800 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 dark:bg-blue-600';
const SECONDARY =
  'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#D4D4D8] bg-white px-3 text-[13px] font-medium text-[#0A0A0A] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50 dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5] dark:hover:bg-[#222222]';
const STEP = 'text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]';
const HINT = 'text-[13px] text-[#52525B] dark:text-[#A1A1AA]';

export type EpisodeActions = {
  /** These answer whether it worked; the caller shows the message. */
  onAddVoice: (script: ScriptPackage, file: File, tool: VoiceTool) => Promise<boolean>;
  onUseVoice: (episodeId: string, trackId: string, inUse: boolean) => Promise<void>;
  onAddCut: (script: ScriptPackage, file: File, tool: EditTool) => Promise<boolean>;
  onReviewCut: (episodeId: string, cutId: string, decision: ShotTake['status'], note?: string) => Promise<void>;
};

type Props = EpisodeActions & {
  script: ScriptPackage;
  shots: ShotRecord[];
  episode: EpisodeRecord | undefined;
  assets: AssetRecord[];
  rightsRecords: RightsRecord[];
  onNavigate: (screen: ScreenId) => void;
};

/** Where the export stands: a person's rights decision, not the picture approval, clears it for release. */
function rightsStatus(record: RightsRecord | undefined) {
  if (!record) return { tone: 'slate', label: 'Rights review not opened' } as const;
  if (record.riskState === 'Red' || record.publicationHeld) return { tone: 'red', label: 'Held: not cleared for release' } as const;
  if (record.riskState === 'Green' && record.reviewedAt) return { tone: 'green', label: `Cleared for release by ${record.reviewerName}` } as const;
  return { tone: 'amber', label: 'Waiting for a rights review' } as const;
}

function save(name: string, content: Blob) {
  const url = URL.createObjectURL(content);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // the browser may still be reading a large file
}

const saveText = (name: string, text: string) => save(name, new Blob([text], { type: 'text/plain' }));

function UploadButton({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    await onFile(file);
    input.value = ''; // so the same file can be chosen again
    setBusy(false);
  };
  return (
    <label className={PRIMARY}>
      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
      {busy ? 'Uploading…' : label}
      <input type="file" className="sr-only" accept={accept} disabled={busy} onChange={choose} />
    </label>
  );
}

type VoiceRowProps = { asset: AssetRecord; inUse: boolean; onUse: (inUse: boolean) => Promise<void> };

function VoiceRow({ asset, inUse, onUse }: VoiceRowProps) {
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const toggleUse = async () => {
    setBusy(true);
    await onUse(!inUse);
    setBusy(false);
  };
  return (
    <li className="border-t border-[#E4E4E7] py-3 dark:border-[#2A2A2A]">
      <p className="text-[13px] break-all text-[#0A0A0A] dark:text-slate-200">
        {asset.name}
        {!inUse && ' (set aside)'}
      </p>
      <p className={HINT}>{asset.provenanceLabel}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={SMALL_BUTTON} aria-expanded={listening} onClick={() => setListening((on) => !on)}>
          {listening ? 'Close player' : 'Listen'}
        </button>
        <a className={SMALL_BUTTON} href={aiposApi.projectFileUrl(asset.projectId, asset.id)} download>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download
        </a>
        <button type="button" className={SMALL_BUTTON} disabled={busy} onClick={toggleUse}>
          {inUse ? 'Set aside' : 'Use again'}
        </button>
      </div>
      {listening && <MediaPlayer asset={asset} />}
    </li>
  );
}

/** Voice, assembly and the finished cut. The tools are outside AIPOS; what comes back is recorded and reviewed here. */
export function EpisodePanel({ script, shots, episode, assets, rightsRecords, onNavigate, onAddVoice, onUseVoice, onAddCut, onReviewCut }: Props) {
  const [voiceTool, setVoiceTool] = useState<VoiceTool>(VOICE_TOOLS[0]);
  const [editTool, setEditTool] = useState<EditTool>(EDIT_TOOLS[0]);

  const [copyState, setCopyState] = useState('');
  const [saving, setSaving] = useState('');

  const tracks = (episode?.voiceTracks ?? []).flatMap((track) => {
    const asset = assets.find((a) => a.id === track.assetId);
    return asset ? [{ track, asset }] : [];
  });
  const voices = tracks.filter(({ track }) => !track.setAside).map(({ asset }) => asset);
  const files = takeFiles(shots, assets);
  const narration = narrationText(shots);
  const mixedFormats = new Set(shots.map((s) => s.aspectRatio)).size > 1;
  const waiting = shots.filter((s) => !s.takes.some((t) => t.status === 'approved')).map((s) => s.number);
  const approvedCut = episode?.cuts.find((c) => c.status === 'approved');
  const rights = rightsStatus(rightsRecords.find((r) => approvedCut && r.assetId === approvedCut.assetId));
  const baseName = script.title.replace(/[^\p{L}\p{N}]+/gu, '-');

  const copyNarration = async () => {
    try {
      await navigator.clipboard.writeText(narration);
      setCopyState('Copied.');
    } catch {
      setCopyState('Could not copy. Download it instead.');
    }
  };

  const saveTakes = async () => {
    try {
      const zip = await zipFiles(
        files.map(({ name, asset }, index) => ({
          name,
          read: async () => {
            setSaving(`Collecting ${index + 1} of ${files.length}…`);
            const res = await fetch(aiposApi.projectFileUrl(asset.projectId, asset.id));
            if (!res.ok) throw new Error(`${name} could not be downloaded (${res.status}).`);
            return res.blob();
          },
        }))
      );
      save(`${baseName}-takes.zip`, zip);
      setSaving(`Downloaded ${files.length} ${files.length === 1 ? 'video' : 'videos'}.`);
    } catch (err) {
      setSaving(err instanceof Error ? err.message : 'The download failed. Try again.');
    }
  };

  return (
    <SectionCard
      title="Finish the episode"
      meta={
        approvedCut
          ? `Cut ${approvedCut.number} is approved: this is the episode's export. Nothing is published.`
          : 'Voice and editing tools are not connected. Make the voice track and the edit yourself, then add them here.'
      }
    >
      <div className="space-y-8">
        <div>
          <h3 className={STEP}>1. Voice track</h3>
          <p className={`mt-1 ${HINT}`}>Record or generate the narration from the script’s lines, then add the audio file.</p>
          {narration && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className={SECONDARY} onClick={copyNarration}>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy narration
              </button>
              <button type="button" className={SECONDARY} onClick={() => saveText(`${baseName}-narration.txt`, narration)}>
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Download narration
              </button>
              <span role="status" className={HINT}>
                {copyState}
              </span>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="voice-tool" className={LABEL}>
                Made with
              </label>
              <select
                id="voice-tool"
                value={voiceTool}
                onChange={(e) => setVoiceTool(VOICE_TOOLS.find((t) => t === e.target.value) ?? VOICE_TOOLS[0])}
                className={FIELD}
              >
                {VOICE_TOOLS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </div>
            <UploadButton
              label="Add voice track"
              accept={filesOf('audio')}
              onFile={async (file) => void (await onAddVoice(script, file, voiceTool))}
            />
          </div>
          {episode && tracks.length > 0 && (
            <ul className="mt-4">
              {tracks.map(({ track, asset }) => (
                <VoiceRow key={track.id} asset={asset} inUse={!track.setAside} onUse={(inUse) => onUseVoice(episode.id, track.id, inUse)} />
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className={STEP}>2. Put it together</h3>
          <p className={`mt-1 ${HINT}`}>
            Download the approved takes in one zip, numbered in order, and the edit list, which gives each shot’s video and line. Edit them with the
            voice track in your editor. The captions are a draft: their timing is worked out from the shot lengths, so line them up with the voice.
          </p>
          {mixedFormats && (
            <p className="mt-2 text-[13px] text-amber-700 dark:text-amber-400">
              Some shots are wide and some are tall. An episode needs one format, so check the shots before you edit.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={SECONDARY} disabled={files.length === 0 || saving.endsWith('…')} onClick={saveTakes}>
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              Download approved takes ({files.length})
            </button>
            <button
              type="button"
              className={SECONDARY}
              onClick={() => saveText(`${baseName}-edit-list.txt`, editList(script, shots, voices, assets))}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Download edit list
            </button>
            {narration && (
              <button type="button" className={SECONDARY} onClick={() => saveText(`${baseName}-captions-draft.srt`, captionsDraft(shots))}>
                <Captions className="h-3.5 w-3.5" aria-hidden="true" />
                Download draft captions
              </button>
            )}
            <span role="status" className={HINT}>
              {saving}
            </span>
          </div>
        </div>

        <div>
          <h3 className={STEP}>3. Add the finished cut and approve it</h3>
          {waiting.length > 0 ? (
            <p className={`mt-1 ${HINT}`}>Approve a take for every shot first. Still missing: shot {waiting.join(', ')}.</p>
          ) : (
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="edit-tool" className={LABEL}>
                  Edited in
                </label>
                <select
                  id="edit-tool"
                  value={editTool}
                  onChange={(e) => setEditTool(EDIT_TOOLS.find((t) => t === e.target.value) ?? EDIT_TOOLS[0])}
                  className={FIELD}
                >
                  {EDIT_TOOLS.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              <UploadButton label="Add cut" accept={filesOf('video')} onFile={async (file) => void (await onAddCut(script, file, editTool))} />
            </div>
          )}
          {episode && episode.cuts.length > 0 && (
            <ol className="mt-4">
              {[...episode.cuts].reverse().map((cut) => (
                <TakeRow
                  key={cut.id}
                  noun="Cut"
                  take={cut}
                  asset={assets.find((a) => a.id === cut.assetId)}
                  onReview={(cutId, decision, note) => onReviewCut(episode.id, cutId, decision, note)}
                />
              ))}
            </ol>
          )}
          {approvedCut && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <StatusText tone={rights.tone} label={rights.label} />
              {rights.tone !== 'green' && (
                <button type="button" className="text-[13px] font-medium text-blue-700 hover:underline dark:text-blue-400" onClick={() => onNavigate('quality-rights')}>
                  Review rights in Quality & Rights
                </button>
              )}
            </div>
          )}
          {approvedCut && (
            <a className={`mt-3 ${SECONDARY}`} href={aiposApi.projectFileUrl(script.projectId, approvedCut.assetId)} download>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download the approved export
            </a>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
