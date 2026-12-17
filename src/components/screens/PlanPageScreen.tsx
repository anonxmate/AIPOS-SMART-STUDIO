import { ArrowRight } from 'lucide-react';
import { PLAN_PAGES } from '../../data/planPages';
import type { FeatureStatus, PlanScreenId, ScreenId } from '../../types/aipos';
import { PageHeader, SectionCard } from '../ui/Primitives';

type Props = {
  screen: PlanScreenId;
  onNavigate: (screen: ScreenId) => void;
};

/** A division or studio tool of the blueprint that does not work yet, or only partly. */
export function PlanPageScreen({ screen, onNavigate }: Props) {
  const { name, division, intro, status, sections, rules, needs, today } = PLAN_PAGES[screen];

  return (
    <div className="space-y-8">
      <PageHeader title={name} subtitle={intro} maturity={status as FeatureStatus} />

      <section aria-label="Where this stands" className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
        <div>
          <h2 className="text-xs text-slate-500 dark:text-slate-400">
            {division ? `Division ${String(division).padStart(2, '0')}, needed first` : 'Needed first'}
          </h2>
          <p className="mt-1 text-[15px] text-[#0A0A0A] dark:text-[#F5F5F5]">{needs}</p>
        </div>
        {today && (
          <div>
            <h2 className="text-xs text-slate-500 dark:text-slate-400">What you can use today</h2>
            <p className="mt-1 text-[15px] text-[#0A0A0A] dark:text-[#F5F5F5]">{today.text}</p>
            <button
              type="button"
              onClick={() => onNavigate(today.screen)}
              className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {today.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {sections.map((section) => (
        <SectionCard key={section.title} title={section.title}>
          <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-4">
            {section.items.map((item) => (
              <li
                key={item}
                className="border-t border-[#E4E4E7] py-2.5 text-[15px] text-[#0A0A0A] dark:border-[#2A2A2A] dark:text-slate-200"
              >
                {item}
              </li>
            ))}
          </ul>
        </SectionCard>
      ))}

      <SectionCard title="Rules it must keep">
        <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-[15px] text-[#3F3F46] dark:text-slate-300">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
