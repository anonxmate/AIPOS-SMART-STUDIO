import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Layers,
  PenTool,
  Plus,
  Tv,
} from 'lucide-react';
import type {
  FacelessTopicItem,
  FacelessWorkflowStep,
  ProductionVertical,
  WorkspaceSnapshot,
} from '../../types/aipos';
import { PageHeader, STUDIO_EASE, SectionCard, StatusText } from '../ui/Primitives';

const FACELESS_STEPS: FacelessWorkflowStep[] = [
  'Topic',
  'Research',
  'Script',
  'Voice',
  'Visuals',
  'Video',
  'Edit',
  'Final-Audio Transcription',
  'Captions / Localisation',
  'QC',
  'Thumbnail',
  'SEO Metadata',
  'Approval',
  'Publishing Package',
];

/** The workspace lists this screen reads; its loader fetches exactly these (GET /api/collections). */
export const FACELESS_STUDIO_LISTS = ['facelessChannels', 'facelessTopics'] as const;

export function FacelessContentStudio({
  workspace,
  onOpenScriptEngine,
  onCreateChannel,
  onCreateTopic,
  onAdvanceTopicStep,
}: {
  /** Only the lists named in FACELESS_STUDIO_LISTS. */
  workspace: Pick<WorkspaceSnapshot, (typeof FACELESS_STUDIO_LISTS)[number]>;
  onOpenScriptEngine: (vertical: ProductionVertical, seedTopic?: FacelessTopicItem) => void;
  onCreateChannel: (payload: {
    name: string;
    niche: string;
    audience: string;
    language: string;
    brandVoice: string;
    narratorVoice: string;
    cadence: string;
  }) => Promise<void>;
  onCreateTopic: (payload: {
    channelId: string;
    projectId: string;
    title: string;
    sourceEvidenceRef: string;
    nativeFormats: FacelessTopicItem['nativeFormats'];
  }) => Promise<void>;
  onAdvanceTopicStep: (topicId: string, nextStep?: FacelessWorkflowStep) => Promise<void>;
}) {
  const [selectedChannelId, setSelectedChannelId] = useState<string>('all');
  const [showChannelForm, setShowChannelForm] = useState(false);
  const [showTopicForm, setShowTopicForm] = useState(false);

  const [chName, setChName] = useState('');
  const [chNiche, setChNiche] = useState('');
  const [chAudience, setChAudience] = useState('Lifelong learners & creators');
  const [chLang, setChLang] = useState('English + Nigerian Pidgin Captions');
  const [chVoice, setChVoice] = useState('Warm Explanatory Narrator (Consent-Locked)');

  const [topChannelId, setTopChannelId] = useState(workspace.facelessChannels[0]?.id ?? '');
  const [topTitle, setTopTitle] = useState('');
  const [topEvidence, setTopEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredTopics = workspace.facelessTopics.filter((t) =>
    selectedChannelId === 'all' ? true : t.channelId === selectedChannelId
  );

  const handleChannelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chName.trim()) return;
    setSubmitting(true);
    try {
      await onCreateChannel({
        name: chName.trim(),
        niche: chNiche.trim() || 'Educational Visual Explainers',
        audience: chAudience.trim(),
        language: chLang.trim(),
        brandVoice: 'Clear, structured, evidence-first narrative',
        narratorVoice: chVoice.trim(),
        cadence: '2 Long-Form/wk + 4 Native Shorts/wk',
      });
      setChName('');
      setChNiche('');
      setShowChannelForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topTitle.trim()) return;
    setSubmitting(true);
    try {
      await onCreateTopic({
        channelId: topChannelId || workspace.facelessChannels[0]?.id || '',
        projectId: 'proj-faceless-01',
        title: topTitle.trim(),
        sourceEvidenceRef: topEvidence.trim() || 'Verified Research Briefing (DEMO)',
        nativeFormats: ['YouTube Long-Form 16:9', 'YouTube Shorts 9:16', 'TikTok 9:16', 'Instagram Reels 9:16'],
      });
      setTopTitle('');
      setTopEvidence('');
      setShowTopicForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faceless Social Content Factory"
        subtitle="Manage multi-channel faceless profiles, evidence-backed topic backlogs, the 14-step production workflow, and native 16:9 / 9:16 deliverables without blind cropping or virality guarantees."
        maturity="Implemented (Demo)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowChannelForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 whitespace-nowrap dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Channel Profile</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTopicForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 whitespace-nowrap dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Topic</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenScriptEngine('faceless')}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Script Kitchen</span>
            </button>
          </div>
        }
      />

      {/* Analytics Integrity Notice */}
      <div className="rounded-lg border border-[#E4E4E7] bg-white px-4 py-3 text-xs text-[#52525B] dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-[#A1A1AA]">
        <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Editorial & Format Discipline:</span>{' '}
        Topic scores measure relevance, originality, audience fit, evidence, and channel fit as <strong>pre-production estimates only</strong> (no promised virality). Native versions are engineered per platform (16:9 YouTube vs 9:16 Shorts/TikTok/Reels) — never lazy center-crops.
      </div>

      {/* Optional Add Channel Form */}
      {showChannelForm && (
        <SectionCard title="Create Faceless Channel Profile" meta="Define niche, voice, language, and approval gates">
          <form onSubmit={handleChannelSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <input
              type="text"
              required
              value={chName}
              onChange={(e) => setChName(e.target.value)}
              placeholder="Channel name (e.g., Lagos Architectural Mysteries)"
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <input
              type="text"
              value={chNiche}
              onChange={(e) => setChNiche(e.target.value)}
              placeholder="Niche & content pillars"
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <input
              type="text"
              value={chLang}
              onChange={(e) => setChLang(e.target.value)}
              placeholder="Languages"
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <input
              type="text"
              value={chAudience}
              onChange={(e) => setChAudience(e.target.value)}
              placeholder="Target audience"
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <input
              type="text"
              value={chVoice}
              onChange={(e) => setChVoice(e.target.value)}
              placeholder="Narrator voice profile"
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
              >
                Save Channel
              </button>
              <button
                type="button"
                onClick={() => setShowChannelForm(false)}
                className="rounded-md border border-[#E4E4E7] px-3 py-2 text-slate-600 dark:border-[#2A2A2A] dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </form>
        </SectionCard>
      )}

      {/* Optional Add Topic Form */}
      {showTopicForm && (
        <SectionCard title="Queue Verified Faceless Topic" meta="Attach primary evidence reference prior to Script Kitchen drafting">
          <form onSubmit={handleTopicSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
            <select
              value={topChannelId}
              onChange={(e) => setTopChannelId(e.target.value)}
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            >
              {workspace.facelessChannels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={topTitle}
              onChange={(e) => setTopTitle(e.target.value)}
              placeholder="Topic working title..."
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] sm:col-span-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <input
              type="text"
              value={topEvidence}
              onChange={(e) => setTopEvidence(e.target.value)}
              placeholder="Primary source / citation reference"
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] sm:col-span-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
              >
                Queue Topic
              </button>
              <button
                type="button"
                onClick={() => setShowTopicForm(false)}
                className="rounded-md border border-[#E4E4E7] px-3 py-2 text-slate-600 dark:border-[#2A2A2A] dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </form>
        </SectionCard>
      )}

      {/* Channel Profiles Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {workspace.facelessChannels.map((channel) => {
          const isSelected = selectedChannelId === channel.id;
          return (
            <SectionCard
              key={channel.id}
              title={channel.name}
              meta={`${channel.niche} · ${channel.cadence}`}
              action={
                <button
                  type="button"
                  onClick={() => setSelectedChannelId(isSelected ? 'all' : channel.id)}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${
                    isSelected
                      ? 'bg-blue-700 text-white dark:bg-blue-600'
                      : 'border border-[#E4E4E7] text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]'
                  }`}
                >
                  {isSelected ? 'Showing Channel' : 'Filter Backlog'}
                </button>
              }
            >
              <div className="space-y-1.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                <div>
                  <strong className="text-[#0A0A0A] dark:text-slate-200">Audience & Language:</strong>{' '}
                  {channel.audience} · {channel.language}
                </div>
                <div>
                  <strong className="text-[#0A0A0A] dark:text-slate-200">Brand Voice:</strong>{' '}
                  {channel.brandVoice}
                </div>
                <div>
                  <strong className="text-[#0A0A0A] dark:text-slate-200">Narrator & Visuals:</strong>{' '}
                  {channel.narratorVoice} · {channel.visualIdentity}
                </div>
                <div>
                  <strong className="text-[#0A0A0A] dark:text-slate-200">Approval Rule:</strong>{' '}
                  {channel.approvalRule}
                </div>
              </div>
            </SectionCard>
          );
        })}
      </div>

      {/* Topic Backlog & 14-Step Production Pipeline */}
      <SectionCard
        title="Scored Topic Backlog & 14-Step Factory Workflow (DEMO)"
        meta="Topic → Research → Script → Voice → Visuals → Video → Edit → Final-Audio Transcription → Captions / Localisation → QC → Thumbnail → SEO Metadata → Approval → Publishing Package"
      >
        <div className="space-y-4">
          {filteredTopics.map((topic) => {
            const stepIdx = FACELESS_STEPS.indexOf(topic.currentStep);
            const pct = Math.round(((stepIdx + 1) / FACELESS_STEPS.length) * 100);
            return (
              <motion.div
                key={topic.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: STUDIO_EASE }}
                className="rounded-lg border border-[#E4E4E7] p-4 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/35"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-blue-700 dark:text-blue-400">{topic.channelName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Step {stepIdx + 1}/14: {topic.currentStep}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{pct}%</span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {topic.title}
                    </h3>
                    <p className="mt-1 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                      Source Evidence: {topic.sourceEvidenceRef}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenScriptEngine('faceless', topic)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200 dark:hover:bg-[#222222]"
                    >
                      <PenTool className="h-3 w-3" aria-hidden="true" />
                      <span>Cook in Script Kitchen</span>
                    </button>
                    {topic.currentStep !== 'Publishing Package' && (
                      <button
                        type="button"
                        onClick={() => onAdvanceTopicStep(topic.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                      >
                        <span>Advance Step</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Diagnostic Fit Scores */}
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E4E4E7]/70 pt-3 sm:grid-cols-5 dark:border-[#2A2A2A]">
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Relevance</span>
                    <div className="font-mono font-semibold tabular-nums">{topic.relevanceScore}/100</div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Originality</span>
                    <div className="font-mono font-semibold tabular-nums">{topic.originalityScore}/100</div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Audience Fit</span>
                    <div className="font-mono font-semibold tabular-nums">{topic.audienceFitScore}/100</div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Evidence</span>
                    <div className="font-mono font-semibold tabular-nums">{topic.evidenceScore}/100</div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Channel Fit</span>
                    <div className="font-mono font-semibold tabular-nums">{topic.channelFitScore}/100</div>
                  </div>
                </div>

                {/* 14-Step Mini Progress Ribbon */}
                <div className="mt-3 flex flex-wrap items-center gap-1">
                  {FACELESS_STEPS.map((st, idx) => {
                    const done = idx < stepIdx;
                    const active = idx === stepIdx;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onAdvanceTopicStep(topic.id, st)}
                        className={`rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                          active
                            ? 'bg-blue-700 font-semibold text-white dark:bg-blue-600'
                            : done
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-[#111111] dark:text-slate-400'
                        }`}
                        title={`Set workflow step to ${st}`}
                      >
                        {idx + 1}. {st}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Native Formats: {topic.nativeFormats.join(' · ')}</span>
                  </div>
                  <StatusText tone="amber" label={topic.authorisedMetricsNote} />
                </div>
              </motion.div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
