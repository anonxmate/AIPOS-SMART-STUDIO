import { useEffect, useState } from 'react';
import type { ProjectRecords } from '../types/aipos';
import { aiposApi } from './api';

export type ProjectRecordsState =
  | { status: 'loading' }
  | { status: 'ready'; records: ProjectRecords; refreshing: boolean }
  | { status: 'error'; message: string };

/**
 * Loads one project's records from GET /api/projects/:id. `revision` is any value that
 * changes after a write (the app passes its workspace object), which triggers a reload.
 * While a reload runs the last records stay on screen, so the page does not flash.
 * Answers that arrive after the project changed are dropped.
 */
export function useProjectRecords(projectId: string, revision: unknown): ProjectRecordsState {
  const [state, setState] = useState<ProjectRecordsState>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    setState((prev) =>
      prev.status === 'ready' && prev.records.project.id === projectId ? { ...prev, refreshing: true } : { status: 'loading' }
    );
    aiposApi
      .fetchProject(projectId)
      .then((records) => {
        if (current) setState({ status: 'ready', records, refreshing: false });
      })
      .catch((err: unknown) => {
        if (current) setState({ status: 'error', message: err instanceof Error ? err.message : 'Unable to load this project.' });
      });
    return () => {
      current = false;
    };
  }, [projectId, revision]);

  return state;
}
