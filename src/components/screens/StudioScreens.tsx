import { ArrowRight } from 'lucide-react';
import {
  MUSIC_AGENTS,
  MUSIC_APPROVAL_STAGE,
  MUSIC_PROVIDERS,
  MUSIC_WORKFLOW,
  STUDIO_DIVISIONS,
} from '../../data/aiStudio';
import type { CharacterOrSpeaker, ScreenId, WorkspaceSnapshot } from '../../types/aipos';
import { PageHeader, SectionCard, StatusText } from '../ui/Primitives';
import { statusTone } from '../ui/statusTone';

/** The workspace lists these screens read; their loader fetches exactly these (GET /api/collections). */
export const STUDIO_SCREEN_LISTS = ['characters', 'projects'] as const;

const KIND_LABELS: Record<CharacterOrSpeaker['kind'], string> = {
  movie_character: 'Virtual actor',
  cartoon_canonical: 'Cartoon character',
  documentary_subject: 'Presenter or narrator',
  speaker_diarized: 'Speaker in an imported video',
};

type Props = {
  screen: 'character-universe' | 'music-entertainment' | 'studio-divisions';
  /** Only the lists named in STUDIO_SCREEN_LISTS. */
  workspace: Pick<WorkspaceSnapshot, (typeof STUDIO_SCREEN_LISTS)[number]>;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
};

export function StudioScreens({ screen, workspace, onNavigate, onOpenProject }: Props) {
  return (
    <div className="space-y-8">
      {screen === 'character-universe' && <CharacterUniverse workspace={workspace} onOpenProject={onOpenProject} />}
      {screen === 'music-entertainment' && <MusicEntertainment />}
      {screen === 'studio-divisions' && <StudioDivisions onNavigate={onNavigate} />}
    </div>
  );
}

function CharacterUniverse({ workspace, onOpenProject }: Pick<Props, 'workspace' | 'onOpenProject'>) {
  const titles = new Map(workspace.projects.map((p) => [p.id, p.title]));
  // Speakers in imported videos are people in someone's recording, not studio characters.
  const characters = workspace.characters.filter((c) => c.kind !== 'speaker_diarized');

  return (
    <>
      <PageHeader
        title="Characters & Worlds"
        subtitle="One permanent identity for every virtual actor, cartoon character, presenter and place, so they look and sound the same in every scene. Original identities only, never a copy of a real person."
        maturity="Partially Implemented"
      />
      <SectionCard
        title={`Characters (${characters.length})`}
        meta="Each character belongs to its project. Using one in another project will need your permission; that step is not built yet."
      >
        {characters.length === 0 ? (
          <p className="text-[13px] text-[#52525B] dark:text-[#A1A1AA]">No characters yet.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3">
            {characters.map((c) => (
              <li key={c.id} className="flex flex-col border-t border-[#E4E4E7] py-4 dark:border-[#2A2A2A]">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{c.id.toUpperCase()}</span>
                  <span>{KIND_LABELS[c.kind]}</span>
                </div>
                <h3 className="mt-1 text-lg font-semibold tracking-[-0.01em] text-[#0A0A0A] dark:text-[#F5F5F5]">
                  {c.canonicalName}
                </h3>
                <dl className="mt-2 space-y-2 text-[13px]">
                  <Detail term="Role" value={c.roleOrLabel} />
                  <Detail term="Voice" value={c.voiceProfile} />
                  <Detail term="Always the same" value={c.continuityRules} />
                </dl>
                <button
                  type="button"
                  onClick={() => onOpenProject(c.projectId)}
                  className="mt-3 inline-flex items-center gap-1 self-start text-left text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  {titles.get(c.projectId) ?? 'Open project'}
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard title="Places and environments" action={<StatusText tone="slate" label="Planned" />}>
        <p className="max-w-3xl text-[13px] leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
          Each place will get its own ID, approved reference images, weather, lighting and props, so a street or room
          stays the same between shots. There are no environment records in the app yet.
        </p>
      </SectionCard>
    </>
  );
}

function Detail({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500 dark:text-slate-400">{term}</dt>
      <dd className="text-[#3F3F46] dark:text-slate-300">{value}</dd>
    </div>
  );
}

function MusicEntertainment() {
  return (
    <>
      <PageHeader
        title="Music Entertainment"
        subtitle="Virtual artists and original songs, made audio first: the song is finished and approved before its music video starts. This division is planned. Nothing here can create music yet."
        maturity="Planned"
      />
      <SectionCard title="From artist to release">
        <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-5">
          {MUSIC_WORKFLOW.map(({ stage, work }, index) => {
            const isGate = stage === MUSIC_APPROVAL_STAGE;
            return (
              <li
                key={stage}
                className={`border-t py-4 ${isGate ? 'border-blue-700 dark:border-blue-400' : 'border-[#E4E4E7] dark:border-[#2A2A2A]'}`}
              >
                <span
                  className={`folio text-2xl ${isGate ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-1 text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{stage}</h3>
                <p className="mt-1 text-[13px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">{work}</p>
              </li>
            );
          })}
        </ol>
      </SectionCard>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <SectionCard title="Music agents" meta="AI roles planned for this division.">
          <ul className="grid grid-cols-2 gap-x-6 text-[13px] text-[#0A0A0A] dark:text-slate-200">
            {MUSIC_AGENTS.map((name) => (
              <li key={name} className="border-t border-[#E4E4E7] py-2 dark:border-[#2A2A2A]">
                {name}
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Music tools" meta="Order of preference. None is connected, and terms and rights are not checked yet.">
          <ul className="text-[13px]">
            {MUSIC_PROVIDERS.map(({ name, role }) => (
              <li key={name} className="flex justify-between gap-4 border-t border-[#E4E4E7] py-2 dark:border-[#2A2A2A]">
                <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{name}</span>
                <span className="text-[#52525B] dark:text-[#A1A1AA]">{role}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </>
  );
}

function StudioDivisions({ onNavigate }: Pick<Props, 'onNavigate'>) {
  const usable = STUDIO_DIVISIONS.filter((d) => d.status.startsWith('Implemented')).length;
  const partial = STUDIO_DIVISIONS.filter((d) => d.status === 'Partially Implemented').length;

  return (
    <>
      <PageHeader
        title="All Divisions"
        subtitle={`The 31 divisions of the AIPOS blueprint and how far each one is. ${usable} can be used, most with sample data. ${partial} are partly built. The rest are planned, paused or deferred.`}
        maturity="Partially Implemented"
      />
      <ol className="grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3">
        {STUDIO_DIVISIONS.map(({ no, name, does, status, screen }) => (
          <li key={no} className="flex gap-4 border-t border-[#E4E4E7] py-4 dark:border-[#2A2A2A]">
            <span className="folio w-9 shrink-0 text-2xl text-slate-400 dark:text-slate-500">
              {String(no).padStart(2, '0')}
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{name}</h2>
              <p className="mt-0.5 text-[13px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">{does}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                <StatusText tone={statusTone(status)} label={status} />
                {screen && (
                  <button
                    type="button"
                    onClick={() => onNavigate(screen)}
                    aria-label={`Open ${name}`}
                    className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                  >
                    Open
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
