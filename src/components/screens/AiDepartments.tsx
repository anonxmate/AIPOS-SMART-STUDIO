import { ArrowRight } from 'lucide-react';
import { AGENT_CONTRACT, AI_DEPARTMENTS, type AiAgent } from '../../data/aiStudio';
import type { ScreenId, TaskJob } from '../../types/aipos';
import { SectionCard, StatusText } from '../ui/Primitives';
import { statusTone } from '../ui/statusTone';

const OPEN_STATES: TaskJob['status'][] = ['queued', 'running', 'blocked', 'awaiting_approval'];

type Props = {
  tasks: TaskJob[];
  onNavigate: (screen: ScreenId) => void;
};

/** Division 02: who does the work. Every role is an AI agent; the Owner approves. */
export function AiDepartments({ tasks, onNavigate }: Props) {
  const openTasks = tasks.filter((t) => OPEN_STATES.includes(t.status));

  return (
    <>
      <SectionCard
        title="Every role is an AI agent"
        meta="You are the only person the studio needs. Agents prepare the work and you approve it. They do not run on their own yet: these are the terms each one will work under."
      >
        <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-5">
          {AGENT_CONTRACT.map(([term, value]) => (
            <div key={term} className="border-t border-[#E4E4E7] py-3 dark:border-[#2A2A2A]">
              <dt className="text-xs text-slate-500 dark:text-slate-400">{term}</dt>
              <dd className="mt-1 text-[13px] font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{value}</dd>
            </div>
          ))}
        </dl>
      </SectionCard>

      {AI_DEPARTMENTS.map((department) => (
        <SectionCard key={department.id} title={department.name} meta={department.scope}>
          <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3">
            {department.agents.map((agent) => (
              <AgentEntry
                key={agent.id}
                agent={agent}
                openTasks={openTasks.filter((t) => t.assignee.startsWith(agent.name))}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        </SectionCard>
      ))}
    </>
  );
}

type AgentEntryProps = {
  agent: AiAgent;
  openTasks: TaskJob[];
  onNavigate: (screen: ScreenId) => void;
};

function AgentEntry({ agent, openTasks, onNavigate }: AgentEntryProps) {
  const { screen } = agent;
  return (
    <li className="flex flex-col border-t border-[#E4E4E7] py-4 dark:border-[#2A2A2A]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{agent.id}</span>
        <StatusText tone={statusTone(agent.status)} label={agent.status} />
      </div>
      <h3 className="mt-1 text-[15px] font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{agent.name}</h3>
      <p className="mt-1 text-[13px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">{agent.purpose}</p>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Works with: {agent.tools}</p>
      {openTasks.length > 0 && (
        <p className="mt-1 text-xs text-[#0A0A0A] dark:text-slate-200">
          Assigned: {openTasks[0].title}
          {openTasks.length > 1 && ` and ${openTasks.length - 1} more`}
        </p>
      )}
      {screen && (
        <button
          type="button"
          onClick={() => onNavigate(screen)}
          aria-label={`Open the workspace of the ${agent.name}`}
          className="mt-3 inline-flex items-center gap-1 self-start text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
        >
          Open workspace
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
