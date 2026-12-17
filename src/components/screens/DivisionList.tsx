import { STUDIO_DIVISIONS } from '../../data/aiStudio';
import type { ScreenId } from '../../types/aipos';
import { StatusText } from '../ui/Primitives';
import { statusTone } from '../ui/statusTone';

type Props = {
  onNavigate: (screen: ScreenId) => void;
};

/** The 31 blueprint divisions with their status, each opening its page. */
export function DivisionList({ onNavigate }: Props) {
  return (
    <ol className="grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3">
      {STUDIO_DIVISIONS.map(({ no, name, does, status, screen }) => (
        <li key={no} className="flex gap-4 border-t border-[#E4E4E7] py-4 dark:border-[#2A2A2A]">
          <span className="folio w-9 shrink-0 text-2xl text-slate-400 dark:text-slate-500">
            {String(no).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{name}</h3>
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
  );
}
