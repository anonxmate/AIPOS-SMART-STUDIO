import type { ScriptGenerationOutput } from '../services/geminiService.ts';
import type { Refusal } from './shots.ts';

/**
 * Reads a script a person wrote outside AIPOS. Plain text, one label at the start of a line:
 * Title, Logline, then for each scene Scene, Speaker, Say, Show, Prompt and Fact, and Sources at the end.
 * A line without a label carries on the one above it. Nothing is added that the person did not write.
 */

const MAX_SCENES = 200;
const MAX_FIELD = 3000; // leaves room for the character looks a shot prompt gets (its limit is 5000)
const NARRATOR = 'Narrator';
const SHOT_SECONDS = 8;

type Label = 'title' | 'logline' | 'scene' | 'speaker' | 'say' | 'show' | 'prompt' | 'fact' | 'sources';
type Fields = Partial<Record<Label, string>>;

const LABELLED = /^(title|logline|scene|speaker|say|show|prompt|fact|sources)\s*:\s*(.*)$/i;
const SCENE_LABELS: ReadonlySet<Label> = new Set<Label>(['speaker', 'say', 'show', 'prompt', 'fact']);

export interface WrittenScript {
  title: string;
  durationSeconds: number;
  output: ScriptGenerationOutput;
}

function toScene(fields: Fields): ScriptGenerationOutput['scenes'][number] {
  const speaker = fields.speaker || NARRATOR;
  return {
    sceneHeading: fields.scene ?? '',
    visualOrDirectionCue: fields.show ?? '',
    videoGenerationPrompt: fields.prompt || fields.show || '',
    voiceoverDirection: '',
    speakerOrCharacter: speaker,
    dialogueOrNarration: fields.say ?? '',
    continuityOrFactNote: fields.fact ?? '',
    contextTag: speaker === NARRATOR ? 'narration' : 'dialogue',
  };
}

export function readScriptText(text: string): WrittenScript | Refusal {
  const head: Fields = {};
  const scenes: Fields[] = [];
  let fields = head;
  let label: Label | undefined;

  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const at = `Line ${index + 1}`;
    const match = LABELLED.exec(line);
    if (!match) {
      if (!label) return { error: `${at}: start with a label, such as "Title:".` };
      fields[label] = [fields[label], line].filter(Boolean).join(label === 'sources' ? '\n' : ' ');
      continue;
    }
    label = match[1].toLowerCase() as Label;
    if (label === 'scene') {
      fields = {};
      scenes.push(fields);
    } else if (!SCENE_LABELS.has(label)) {
      fields = head;
    } else if (fields === head) {
      return { error: `${at}: "${match[1]}:" belongs to a scene. Put a "Scene:" line above it.` };
    }
    if (fields[label] !== undefined) return { error: `${at}: "${match[1]}:" is there twice.` };
    fields[label] = match[2];
  }

  if (!head.title || head.title.length < 2) return { error: 'Add a "Title:" line.' };
  if (scenes.length === 0) return { error: 'Add at least one "Scene:".' };
  if (scenes.length > MAX_SCENES) return { error: `A script can have up to ${MAX_SCENES} scenes.` };
  for (const [index, scene] of scenes.entries()) {
    const name = `Scene ${index + 1}`;
    if (!scene.scene) return { error: `${name} needs a name after "Scene:".` };
    if (!scene.show && !scene.prompt) return { error: `${name} (${scene.scene}) needs a "Show:" or a "Prompt:".` };
    if (Object.values(scene).some((value) => value.length > MAX_FIELD)) {
      return { error: `${name} (${scene.scene}) has a part longer than ${MAX_FIELD} characters.` };
    }
  }

  const facts = scenes.flatMap((s) => (s.fact ? [`${s.scene}: ${s.fact}`] : []));
  return {
    title: head.title.slice(0, 120),
    durationSeconds: scenes.length * SHOT_SECONDS,
    output: {
      logline: head.logline ?? '',
      treatmentSummary: '',
      ideaHooks: scenes[0].say ? [scenes[0].say] : [],
      alternateTitles: [],
      beatSheet: [],
      scenes: scenes.map(toScene),
      packagingDraft: { thumbnailConcept: '', descriptionSummary: head.logline ?? '', tags: [] },
      researchDossier: {
        researchInsights: (head.sources ?? '').split('\n').map((s) => s.replace(/^[-*]\s*/, '')).filter(Boolean),
        brainKnowledgeApplied: [],
        verificationChecklist: facts,
      },
      guardrailCompliance: 'Written outside AIPOS. Its facts have not been checked by AIPOS.',
    },
  };
}
