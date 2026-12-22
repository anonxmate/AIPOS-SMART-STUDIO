import { useState, type ChangeEvent } from 'react';
import { Download, FileText, Upload } from 'lucide-react';
import { aiposApi } from '../../lib/api';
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
import { TakeRow } from './ShotTakes';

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
  'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[#D4D4D8] bg-white px-3 text-[13px] font-medium text-[#0A0A0A] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5] dark:hover:bg-[#222222]';
const STEP = 'text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]';
const HINT = 'text-[13px] text-[#52525B] dark:text-[#A1A1AA]';

export type EpisodeActions = {
  /** These answer whether it worked; the caller shows the message. */
  onAddVoice: (script: ScriptPackage, file: File, tool: VoiceTool) => Promise<boolean>;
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

/** The order to edit in: each shot's approved video and its line. Made in the browser, from what is on screen. */
function editList(script: ScriptPackage, shots: ShotRecord[], voices: AssetRecord[], assets: AssetRecord[]): string {
  const lines = [`Edit list: ${script.title} (script ${script.version})`, ''];
  for (const shot of shots) {
    const take = shot.takes.find((t) => t.status === 'approved');
    const file = assets.find((a) => a.id === take?.assetId)?.name ?? 'no approved take yet';
    lines.push(`${String(shot.number).padStart(2, '0')}  ${shot.sceneHeading}  (${shot.durationSec}s)`, `    Video: ${file}`);
    if (shot.dialogue) lines.push(`    Line: ${shot.dialogue}`);
    lines.push('');
  }
  lines.push('Voice tracks:', ...(voices.length > 0 ? voices.map((v) => `    ${v.name}`) : ['    none yet']));
  return lines.join('\n');
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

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

/** Voice, assembly and the finished cut. The tools are outside AIPOS; what comes back is recorded and reviewed here. */
export function EpisodePanel({ script, shots, episode, assets, rightsRecords, onNavigate, onAddVoice, onAddCut, onReviewCut }: Props) {
  const [voiceTool, setVoiceTool] = useState<VoiceTool>(VOICE_TOOLS[0]);
  const [editTool, setEditTool] = useState<EditTool>(EDIT_TOOLS[0]);

  const voices = (episode?.voiceTracks ?? []).flatMap((v) => assets.filter((a) => a.id === v.assetId));
  const waiting = shots.filter((s) => !s.takes.some((t) => t.status === 'approved')).map((s) => s.number);
  const approvedCut = episode?.cuts.find((c) => c.status === 'approved');
  const rights = rightsStatus(rightsRecords.find((r) => approvedCut && r.assetId === approvedCut.assetId));
  const fileName = `${script.title.replace(/[^\p{L}\p{N}]+/gu, '-')}-edit-list.txt`;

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
          {voices.length > 0 && (
            <ul className="mt-3 space-y-2">
              {voices.map((asset) => (
                <li key={asset.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#0A0A0A] dark:text-slate-200">
                  <span className="break-all">{asset.name}</span>
                  <span className={HINT}>{asset.provenanceLabel}</span>
                  <a className="font-medium text-blue-700 hover:underline dark:text-blue-400" href={aiposApi.projectFileUrl(asset.projectId, asset.id)} download>
                    Download
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className={STEP}>2. Put it together</h3>
          <p className={`mt-1 ${HINT}`}>
            Download the approved takes and the edit list, which gives each shot’s video and line in order. Edit them with the voice track in
            your editor.
          </p>
          <button type="button" className={`mt-3 ${SECONDARY}`} onClick={() => download(fileName, editList(script, shots, voices, assets))}>
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Download edit list
          </button>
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
