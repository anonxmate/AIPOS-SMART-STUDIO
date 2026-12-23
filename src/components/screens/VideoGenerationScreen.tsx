import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ScreenId, ScriptPackage, ShotRecord, WorkspaceSnapshot } from '../../types/aipos';
import { PageHeader, SectionCard, StatusText } from '../ui/Primitives';
import { ShotEditor, type ShotEditorProps } from './ShotEditor';
import { EpisodePanel, type EpisodeActions } from './EpisodePanel';

/** Workspace lists this screen reads. */
export const VIDEO_GENERATION_LISTS = ['assets', 'scriptPackages', 'shots', 'episodes', 'rightsRecords'] as const;

type ShotActions = Pick<ShotEditorProps, 'onSavePlan' | 'onAddTake' | 'onReview'>;

type Props = ShotActions &
  EpisodeActions & {
  workspace: Pick<WorkspaceSnapshot, (typeof VIDEO_GENERATION_LISTS)[number]>;
  onPrepareShots: (scriptId: string, aspectRatio: ShotRecord['aspectRatio']) => Promise<void>;
  onNavigate: (screen: ScreenId) => void;
};

const isApproved = (script: ScriptPackage) => script.viralCheck.approvalStatus.startsWith('approved');

function shotStatus({ takes }: ShotRecord) {
  if (takes.some((t) => t.status === 'approved')) return { tone: 'green', label: 'Approved' } as const;
  if (takes.some((t) => t.status === 'candidate')) return { tone: 'amber', label: 'Ready to review' } as const;
  if (takes.length > 0) return { tone: 'red', label: 'Needs a new take' } as const;
  return { tone: 'slate', label: 'No video yet' } as const;
}

type ShotListProps = ShotActions & { shots: ShotRecord[]; assets: WorkspaceSnapshot['assets'] };

function ShotList({ shots, assets, ...actions }: ShotListProps) {
  const [openShotId, setOpenShotId] = useState<string | null>(null);
  return (
    <ol>
      {shots.map((shot) => {
        const open = openShotId === shot.id;
        const status = shotStatus(shot);
        const Arrow = open ? ChevronDown : ChevronRight;
        return (
          <li key={shot.id} className="border-t border-[#E4E4E7] dark:border-[#2A2A2A]">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenShotId(open ? null : shot.id)}
              className="flex w-full items-center gap-4 py-4 text-left hover:bg-white focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-[#161616]"
            >
              <span className="folio w-9 shrink-0 text-2xl text-slate-400 dark:text-slate-500">{String(shot.number).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{shot.sceneHeading}</span>
                <span className="mt-1 block">
                  <StatusText tone={status.tone} label={status.label} />
                </span>
              </span>
              <Arrow className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            </button>
            {open && (
              <div className="sm:pl-[52px]">
                <ShotEditor shot={shot} assets={assets} {...actions} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Scenes of an approved script become shots; each shot collects takes until one is approved. */
export function VideoGenerationScreen({ workspace, onPrepareShots, onNavigate, onAddVoice, onUseVoice, onAddCut, onReviewCut, ...actions }: Props) {
  const scripts = workspace.scriptPackages;
  const [chosenScriptId, setChosenScriptId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [format, setFormat] = useState<ShotRecord['aspectRatio']>('16:9');

  const script = scripts.find((s) => s.id === chosenScriptId) ?? scripts.find(isApproved) ?? scripts[0];
  const shots = workspace.shots.filter((s) => s.scriptPackageId === script?.id).sort((a, b) => a.number - b.number);
  const missing = script ? script.scenes.filter((scene) => !shots.some((s) => s.sceneId === scene.id)).length : 0;
  const outdated = shots.some((s) => s.scriptVersion !== script?.version);
  const approvedCount = shots.filter((s) => s.takes.some((t) => t.status === 'approved')).length;

  const prepare = async (scriptId: string) => {
    setPreparing(true);
    await onPrepareShots(scriptId, shots[0]?.aspectRatio ?? format);
    setPreparing(false);
  };

  const openScriptEngine = (
    <button
      type="button"
      onClick={() => onNavigate('production-script-engine')}
      className="font-medium text-blue-700 hover:underline dark:text-blue-400"
    >
      Open the script engine
    </button>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Video Generation"
        subtitle="Turn an approved script into shots, make each one in Google Flow, then bring the video back and approve it. Flow is not connected, so you do that step yourself."
        maturity="Partially Implemented"
      />

      {!script ? (
        <SectionCard title="No script yet" meta="Shots come from the scenes of a script.">
          {openScriptEngine}
        </SectionCard>
      ) : (
        <>
          <div>
            <label htmlFor="video-script" className="block text-[13px] font-medium text-[#0A0A0A] dark:text-slate-200">
              Script
            </label>
            <select
              id="video-script"
              value={script.id}
              onChange={(e) => setChosenScriptId(e.target.value)}
              className="mt-1 h-10 w-full max-w-2xl rounded-md border border-[#D4D4D8] bg-white px-3 text-[14px] text-[#0A0A0A] dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            >
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({isApproved(s) ? 'approved' : 'not approved yet'})
                </option>
              ))}
            </select>
          </div>

          <SectionCard
            title="Shots"
            meta={
              shots.length > 0
                ? `${approvedCount} of ${shots.length} approved. Approving a take accepts the picture; its rights are still reviewed before release.`
                : undefined
            }
            action={
              isApproved(script) && (missing > 0 || outdated) ? (
                <div className="flex flex-wrap items-center gap-3">
                  {shots.length === 0 && (
                    <select
                      aria-label="Episode format"
                      value={format}
                      onChange={(e) => setFormat(e.target.value === '9:16' ? '9:16' : '16:9')}
                      className="h-10 rounded-md border border-[#D4D4D8] bg-white px-2 text-[13px] text-[#0A0A0A] dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                    >
                      <option value="16:9">Wide, 16:9</option>
                      <option value="9:16">Tall, 9:16</option>
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={preparing}
                    onClick={() => prepare(script.id)}
                    className="min-h-10 rounded-md bg-blue-700 px-4 text-[13px] font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50 dark:bg-blue-600"
                  >
                    {preparing ? 'Preparing…' : missing > 0 ? `Prepare ${missing} ${missing === 1 ? 'shot' : 'shots'}` : 'Update shots from the script'}
                  </button>
                </div>
              ) : undefined
            }
          >
            {!isApproved(script) && (
              <p className="mb-4 text-[15px] text-[#0A0A0A] dark:text-slate-200">
                Approve this script before making video from it. {openScriptEngine}
              </p>
            )}
            {isApproved(script) && shots.length === 0 && (
              <p className="text-[15px] text-[#52525B] dark:text-[#A1A1AA]">
                Each scene becomes one shot, with a prompt that keeps its characters looking the same.
              </p>
            )}
            {outdated && (
              <p className="mb-4 text-[13px] text-amber-700 dark:text-amber-400">
                The script is now {script.version}, and some shots were prepared from an earlier version. Updating brings in its new lines and
                directions. Prompts and takes stay as they are, so check the prompts yourself.
              </p>
            )}
            <ShotList key={script.id} shots={shots} assets={workspace.assets} {...actions} />
          </SectionCard>

          {isApproved(script) && shots.length > 0 && (
            <EpisodePanel
              key={`episode-${script.id}`}
              script={script}
              shots={shots}
              episode={workspace.episodes.find((e) => e.scriptPackageId === script.id)}
              assets={workspace.assets}
              rightsRecords={workspace.rightsRecords}
              onNavigate={onNavigate}
              onAddVoice={onAddVoice}
              onUseVoice={onUseVoice}
              onAddCut={onAddCut}
              onReviewCut={onReviewCut}
            />
          )}
        </>
      )}
    </div>
  );
}
