import { useState, type FormEvent } from 'react';
import type { ProjectSummary, ScriptPackage } from '../../types/aipos';
import { SectionCard } from '../ui/Primitives';

const EXAMPLE = `Title: Name of the episode
Logline: One sentence about it
Scene: Name of the first scene
Say: What the narrator says
Show: What we see
Prompt: The prompt for the video tool
Fact: What to check, and where it comes from
Sources:
- Where the facts come from`;

const FIELD =
  'mt-1 w-full rounded-md border border-[#D4D4D8] bg-white px-3 py-2 text-[14px] text-[#0A0A0A] dark:border-[#3A3A3A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]';
const LABEL = 'block text-[13px] font-medium text-[#0A0A0A] dark:text-slate-200';

type Props = {
  projects: ProjectSummary[];
  scripts: ScriptPackage[];
  /** Answers whether it was added; the caller shows the message. */
  onAdd: (projectId: string, text: string, scriptId?: string) => Promise<boolean>;
};

/** For a script written somewhere else. It is kept word for word and still needs approval. */
export function OwnScriptCard({ projects, scripts, onAdd }: Props) {
  const [chosenId, setChosenId] = useState('');
  const [correctId, setCorrectId] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const projectId = projects.find((p) => p.id === chosenId)?.id ?? projects[0]?.id;
  const own = scripts.filter((s) => s.projectId === projectId && s.providerId === 'custom');
  const correcting = own.find((s) => s.id === correctId)?.id;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setBusy(true);
    if (await onAdd(projectId, text, correcting)) setText('');
    setBusy(false);
  };

  return (
    <SectionCard title="Use your own script" meta="Paste a finished script. AIPOS keeps every word and writes nothing itself.">
      {!projectId ? (
        <p className="text-[14px] text-[#52525B] dark:text-[#A1A1AA]">Create a production project first, with New Project at the top.</p>
      ) : (
        <form onSubmit={submit} className="max-w-3xl space-y-3">
          <div>
            <label htmlFor="own-script-project" className={LABEL}>
              Project for this script
            </label>
            <select id="own-script-project" value={projectId} onChange={(e) => setChosenId(e.target.value)} className={FIELD}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          {own.length > 0 && (
            <div>
              <label htmlFor="own-script-target" className={LABEL}>
                What to do with it
              </label>
              <select
                id="own-script-target"
                value={correcting ?? ''}
                aria-describedby={correcting && 'own-script-target-help'}
                onChange={(e) => setCorrectId(e.target.value)}
                className={FIELD}
              >
                <option value="">Add it as a new script</option>
                {own.map((s) => (
                  <option key={s.id} value={s.id}>
                    Correct “{s.title}” ({s.version})
                  </option>
                ))}
              </select>
              {correcting && (
                <p id="own-script-target-help" className="mt-1 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
                  Paste the whole script with your corrections, keeping the same scenes. It needs approval again. Shots and takes stay.
                </p>
              )}
            </div>
          )}
          <div>
            <label htmlFor="own-script-text" className={LABEL}>
              Script text
            </label>
            <textarea
              id="own-script-text"
              rows={10}
              required
              maxLength={100_000}
              value={text}
              placeholder={EXAMPLE}
              aria-describedby="own-script-help"
              onChange={(e) => setText(e.target.value)}
              className={FIELD}
            />
            <p id="own-script-help" className="mt-1 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
              Start each part with its label: Title, Logline, Scene, Say, Show, Prompt, Fact, Sources. Add Speaker when it is not the narrator.
            </p>
          </div>
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="min-h-10 rounded-md bg-blue-700 px-4 text-[13px] font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50 dark:bg-blue-600"
          >
            {busy ? 'Saving…' : correcting ? 'Correct this script' : 'Add this script'}
          </button>
        </form>
      )}
    </SectionCard>
  );
}
