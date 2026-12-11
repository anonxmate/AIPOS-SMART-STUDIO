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
      <div role="status" aria-label="Loading project" className="space-y-3 py-10">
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
        <button
          type="button"
          onClick={handlers.onBack}
          className="mt-4 text-sm font-medium text-[var(--studio-accent)] underline underline-offset-4"
        >
          Go to Command Centre
        </button>
      </section>
    );
  }

  return <ProjectWorkspace project={state.records.project} records={state.records} {...handlers} />;
}
