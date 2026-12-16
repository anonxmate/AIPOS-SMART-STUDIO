import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scriptGenerationOutputSchema } from '../../server/contracts/scriptGeneration.ts';
import { SCRIPT_FIXTURE_INPUTS } from '../fixtures/scripting/inputs.ts';

const generateContent = vi.fn();

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();
  return {
    ...actual,
    GoogleGenAI: class {
      models = { generateContent };
    },
  };
});

const { generateProductionScriptDemoFallback, generateProductionScriptWithGemini } = await import(
  '../../server/services/geminiService.ts'
);

const fixtureDir = path.resolve(import.meta.dirname, '../fixtures/scripting');

function readFixture(vertical: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(fixtureDir, `${vertical}.demo.json`), 'utf8'));
}

describe('preserved demo story engine (golden fixtures, ADR 0005)', () => {
  it.each(SCRIPT_FIXTURE_INPUTS.map((input) => [input.vertical, input] as const))(
    'reproduces the %s fixture exactly',
    (vertical, input) => {
      const output = generateProductionScriptDemoFallback(input);

      expect(output).toEqual(readFixture(vertical));
    }
  );

  it.each(SCRIPT_FIXTURE_INPUTS.map((input) => [input.vertical, input] as const))(
    'produces %s output that satisfies the script contract',
    (_vertical, input) => {
      const result = scriptGenerationOutputSchema.safeParse(generateProductionScriptDemoFallback(input));

      expect(result.success).toBe(true);
    }
  );

  it('keeps documentary verification and reenactment labels', () => {
    const doc = JSON.stringify(readFixture('documentary'));

    expect(doc).toContain('[SLOT: VERIFY SIGNED RELEASE]');
    expect(doc).toContain('[REENACTMENT / ILLUSTRATIVE]');
  });

  it('keeps real-estate proposed-render and dated-source labels', () => {
    const re = JSON.stringify(readFixture('real-estate'));

    expect(re).toContain('[PROPOSED RENDER]');
    expect(re).toContain('[INSERT DATED SOURCE CITATION]');
  });
});

describe('preserved Gemini script prompt chain', () => {
  const movieInput = SCRIPT_FIXTURE_INPUTS[0];

  beforeEach(() => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key-not-real');
    generateContent.mockReset();
    generateContent.mockResolvedValue({ text: JSON.stringify(readFixture('movie')) });
  });

  it('sends the system instruction, vertical rules and strict JSON schema', async () => {
    await generateProductionScriptWithGemini(movieInput);

    const request = generateContent.mock.calls[0][0];
    const userText: string = request.contents[0].parts[0].text;
    expect(request.config.systemInstruction).toContain('AIPOS Screenwriting, Story Intelligence');
    expect(request.config.responseMimeType).toBe('application/json');
    expect(request.config.responseSchema.required).toEqual([
      'logline',
      'treatmentSummary',
      'ideaHooks',
      'alternateTitles',
      'beatSheet',
      'scenes',
      'packagingDraft',
      'researchDossier',
      'guardrailCompliance',
    ]);
    expect(userText).toContain('Vertical: movie');
    expect(userText).toContain(`<creative_spark>\n${movieInput.sparkPrompt}\n</creative_spark>`);
  });

  it.each([
    ['documentary', '[VERIFY PRIMARY INTERVIEW SOURCE]'],
    ['real-estate', '[LABEL: PROPOSED RENDER]'],
    ['real-estate', '[SOURCE DATE REQUIRED]'],
    ['cartoon', 'family-safe'],
  ])('includes the %s editorial rule "%s" in the prompt', async (vertical, marker) => {
    const input = SCRIPT_FIXTURE_INPUTS.find((i) => i.vertical === vertical)!;

    await generateProductionScriptWithGemini(input);

    expect(generateContent.mock.calls[0][0].contents[0].parts[0].text).toContain(marker);
  });

  it('caps the creative spark at 6,000 characters', async () => {
    await generateProductionScriptWithGemini({ ...movieInput, sparkPrompt: 'x'.repeat(9000) });

    const userText: string = generateContent.mock.calls[0][0].contents[0].parts[0].text;
    expect(userText).toContain('x'.repeat(6000));
    expect(userText).not.toContain('x'.repeat(6001));
  });

  it('returns the parsed model output unchanged', async () => {
    const output = await generateProductionScriptWithGemini(movieInput);

    expect(output).toEqual(readFixture('movie'));
  });

  it('fails clearly on an empty model response', async () => {
    generateContent.mockResolvedValue({ text: '' });

    await expect(generateProductionScriptWithGemini(movieInput)).rejects.toThrow(/empty script generation/);
  });

  it('refuses to call Gemini without a server key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');

    await expect(generateProductionScriptWithGemini(movieInput)).rejects.toThrow(/GEMINI_API_KEY/);
    expect(generateContent).not.toHaveBeenCalled();
  });
});
