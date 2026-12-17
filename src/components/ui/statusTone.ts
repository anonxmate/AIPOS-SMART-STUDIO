import type { DivisionStatus } from '../../data/aiStudio';

/** One colour per status on every screen. Green is kept for what works with real data. */
export function statusTone(status: DivisionStatus): 'green' | 'amber' | 'blue' | 'slate' {
  if (status === 'Implemented') return 'green';
  if (status === 'Implemented (Demo)') return 'blue';
  if (status === 'Partially Implemented' || status === 'Unavailable') return 'amber';
  return 'slate';
}
