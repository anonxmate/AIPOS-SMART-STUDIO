import { ArrowRight } from 'lucide-react';
import { NAV_GROUPS, screenTitle } from '../layout/navigation';
import { FIRST_EPISODE, GUIDE, SECTION_GUIDE, type GuideEntry } from '../../data/guide';
import { isPlanScreen, PLAN_PAGES } from '../../data/planPages';
import type { FeatureStatus, ScreenId } from '../../types/aipos';
import { PageHeader, SectionCard, StatusText } from '../ui/Primitives';
import { statusTone } from '../ui/statusTone';

type Props = { onNavigate: (screen: ScreenId) => void };

const HEADING = 'text-[13px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]';
const BODY = 'mt-1 text-[15px] leading-relaxed text-[#3F3F46] dark:text-slate-300';

/** A plan page described in the same shape as a working one. */
function entryFor(screen: ScreenId): GuideEntry | undefined {
  if (!isPlanScreen(screen)) return GUIDE[screen];
  const page = PLAN_PAGES[screen];
  return {
    about: page.intro,
    steps: page.today ? [`Not ready yet. Today: ${page.today.text}`] : ['Not ready yet. Read the page to see what it will do.'],
    status: page.status as FeatureStatus,
    limits: `Needed first: ${page.needs}`,
  };
}

function OpenLink({ screen, onNavigate }: { screen: ScreenId; onNavigate: Props['onNavigate'] }) {
  return (
    <button
      type="button"
      onClick={() => onNavigate(screen)}
      className="inline-flex items-center gap-1 text-[13px] font-medium text-blue-700 hover:underline dark:text-blue-400"
    >
      Open {screenTitle(screen)}
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}

/** What every menu section and page is for, and how to use it. */
export function GuideScreen({ onNavigate }: Props) {
  return (
    <div className="space-y-10">
      <PageHeader
        title="How to use AIPOS"
        subtitle="What each section of the menu and each page inside it is for, how to use it, and whether it works yet."
        maturity="Implemented"
      />

      <SectionCard title="Your first episode, step by step">
        <ol className="max-w-3xl space-y-4">
          {FIRST_EPISODE.map((step, index) => (
            <li key={step.screen} className="flex gap-4">
              <span className="folio w-7 shrink-0 text-xl text-slate-400 dark:text-slate-500">{index + 1}</span>
              <div>
                <p className="text-[15px] leading-relaxed text-[#0A0A0A] dark:text-slate-200">{step.text}</p>
                <OpenLink screen={step.screen} onNavigate={onNavigate} />
              </div>
            </li>
          ))}
        </ol>
      </SectionCard>

      <nav aria-label="Sections in this guide" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        {NAV_GROUPS.map((group) => (
          <a key={group.label} href={`#guide-${group.label}`} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
            {group.label}
          </a>
        ))}
      </nav>

      {NAV_GROUPS.map((group) => (
        <section key={group.label} id={`guide-${group.label}`} aria-labelledby={`guide-h-${group.label}`} className="scroll-mt-28">
          <div className="border-t-2 border-[#0A0A0A] pt-4 dark:border-[#F5F5F5]">
            <h2 id={`guide-h-${group.label}`} className="text-2xl font-bold tracking-[-0.02em] text-[#0A0A0A] dark:text-[#F5F5F5]">
              {group.label}
            </h2>
            <p className="mt-2 max-w-3xl text-[15px] text-[#0A0A0A] dark:text-slate-200">{SECTION_GUIDE[group.label]?.about}</p>
            <p className="mt-1 max-w-3xl text-[15px] text-[#52525B] dark:text-[#A1A1AA]">{SECTION_GUIDE[group.label]?.how}</p>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
            {group.items
              .filter((item) => entryFor(item.id))
              .map((item) => {
                const entry = entryFor(item.id)!;
                return (
                  <article key={item.id} className="min-w-0 border-t border-[#E4E4E7] pt-4 dark:border-[#2A2A2A]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="text-[17px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{item.label}</h3>
                      <StatusText tone={statusTone(entry.status)} label={entry.status} />
                    </div>
                    <h4 className={`mt-3 ${HEADING}`}>What it is for</h4>
                    <p className={BODY}>{entry.about}</p>
                    <h4 className={`mt-3 ${HEADING}`}>How to use it</h4>
                    <ol className={`${BODY} list-decimal space-y-1 pl-5`}>
                      {entry.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    {entry.limits && <p className="mt-3 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">{entry.limits}</p>}
                    <div className="mt-2">
                      <OpenLink screen={item.id} onNavigate={onNavigate} />
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
