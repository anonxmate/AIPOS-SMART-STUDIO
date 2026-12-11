import type { ComponentProps } from 'react';
import { useProjectRecords } from '../../lib/useProjectRecords';
import { ProjectWorkspace } from './ProjectWorkspace';

type ScreenProps = ComponentProps<typeof ProjectWorkspace>;

/**
 * Loads one project's records for the project screen (M1: screens stop reading the
 * whole workspace). `revision` changes after every write, so the records reload.
 */
export function ProjectWorkspaceLoader({
  projectId,
  revision,
  ...handlers
}: Omit<ScreenProps, 'project' | 'records'> & { projectId: string; revision: unknown }) {
  const state = useProjectRecords(projectId, revision);

  if (state.status === 'loading') {
    return (
      <div role="status" aria-busy="true" className="space-y-3 py-10">
        <span className="sr-only">Loading project…</span>
        <div className="h-8 w-72 animate-pulse bg-[#E4E4E7] dark:bg-[#222222]" />
        <div className="h-px w-full bg-[#0A0A0A] dark:bg-[#F5F5F5]" />
        <div className="h-3 w-full animate-pulse bg-[#F0F0F2] dark:bg-[#1A1A1A]" />
        <div className="h-3 w-2/3 animate-pulse bg-[#F0F0F2] dark:bg-[#1A1A1A]" />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <section aria-labelledby="project-load-error" className="max-w-lg border-l-2 border-rose-600 py-2 pl-4">
        <h1 id="project-load-error" className="text-lg font-bold text-[#0A0A0A] dark:text-[#F5F5F5]">
          Could not load this project
        </h1>
        <p className="mt-1 text-sm text-[#52525B] dark:text-[#A1A1AA]">{state.message}</p>
        <div className="mt-4 flex gap-6 text-sm font-medium">
          <button type="button" onClick={state.retry} className="text-[var(--studio-accent)] underline underline-offset-4">
            Try again
          </button>
          <button type="button" onClick={handlers.onBack} className="text-[#52525B] underline underline-offset-4 dark:text-[#A1A1AA]">
            Go to Command Centre
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      {state.refreshError && (
        <p role="alert" className="mb-4 border-l-2 border-amber-500 py-1 pl-3 text-sm text-[#52525B] dark:text-[#A1A1AA]">
          Could not refresh this project, so it may be out of date ({state.refreshError}).{' '}
          <button type="button" onClick={state.retry} className="font-medium text-[var(--studio-accent)] underline underline-offset-4">
            Refresh
          </button>
        </p>
      )}
      <ProjectWorkspace project={state.records.project} records={state.records} {...handlers} />
    </>
  );
}
