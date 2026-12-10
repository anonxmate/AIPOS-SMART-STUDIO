import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRouter } from '../../server/routes/api.ts';
import { scriptGenerationOutputSchema } from '../../server/contracts/scriptGeneration.ts';
import { SCRIPT_FIXTURE_INPUTS } from '../fixtures/scripting/inputs.ts';

/**
 * Characterisation tests: they record how the prototype API behaves today so
 * M1-M3 changes cannot break the existing screens unnoticed. Tests marked
 * "KNOWN GAP" document behaviour the roadmap will change on purpose.
 */

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRouter);

const DEMO_PROJECT_ID = 'proj-movie-01';

async function generateDemoScript(vertical = 'movie') {
  const input = SCRIPT_FIXTURE_INPUTS.find((i) => i.vertical === vertical)!;
  return request(app)
    .post('/api/production/scripts/generate')
    .send({ ...input, projectId: DEMO_PROJECT_ID, providerId: 'demo', lengthCategory: 'medium', durationSeconds: 600 });
}

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  await request(app).post('/api/workspace/reset');
});

describe('health and workspace', () => {
  it('reports demo mode and Gemini configuration', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, mode: 'DEMO_PROTOTYPE', geminiServerConfigured: false });
  });

  it('KNOWN GAP (M1): returns every project to an anonymous caller', async () => {
    const res = await request(app).get('/api/workspace');

    expect(res.status).toBe(200);
    expect(res.body.projects.length).toBeGreaterThan(1);
  });
});

describe('script generation (demo engine)', () => {
  it.each(SCRIPT_FIXTURE_INPUTS.map((i) => i.vertical))('creates a valid %s script package', async (vertical) => {
    const res = await generateDemoScript(vertical);

    expect(res.status).toBe(201);
    expect(res.body.scriptPackage.providerId).toBe('demo');
    expect(res.body.scriptPackage.version).toMatch(/^v1\.\d+$/);
    expect(scriptGenerationOutputSchema.safeParse(res.body.scriptPackage).success).toBe(true);
  });

  it('copies generated scenes into the project script lines', async () => {
    const before = (await request(app).get('/api/workspace')).body.scripts.length;

    const res = await generateDemoScript('movie');

    const after = res.body.workspace.scripts.length;
    expect(after - before).toBe(res.body.scriptPackage.scenes.length);
  });

  it.each([
    [{ vertical: 'opera' }, /Vertical must be/],
    [{ title: 'x' }, /working script title/],
    [{ sparkPrompt: 'short' }, /premise or creative spark/],
  ])('rejects invalid input %o', async (override, message) => {
    const input = { ...SCRIPT_FIXTURE_INPUTS[0], projectId: DEMO_PROJECT_ID, providerId: 'demo', ...override };

    const res = await request(app).post('/api/production/scripts/generate').send(input);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(message);
  });

  it('refuses Gemini generation when the server key is not configured', async () => {
    const res = await request(app)
      .post('/api/production/scripts/generate')
      .send({ ...SCRIPT_FIXTURE_INPUTS[0], projectId: DEMO_PROJECT_ID, providerId: 'gemini' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/GEMINI_API_KEY is not configured/);
  });

  it('returns 404 for an unknown project', async () => {
    const res = await request(app)
      .post('/api/production/scripts/generate')
      .send({ ...SCRIPT_FIXTURE_INPUTS[0], projectId: 'proj-does-not-exist', providerId: 'demo' });

    expect(res.status).toBe(404);
  });
});

describe('Script Kitchen review flow', () => {
  it('scores, fine-tunes, costs and hands over a script', async () => {
    const created = (await generateDemoScript('movie')).body.scriptPackage;

    const evaluated = await request(app).post(`/api/production/scripts/${created.id}/evaluate`);
    const suggestionIds = evaluated.body.scriptPackage.viralCheck.suggestions.map((s: { id: string }) => s.id);
    const tuned = await request(app)
      .post(`/api/production/scripts/${created.id}/fine-tune`)
      .send({ acceptedSuggestionIds: suggestionIds.slice(0, 2), customNote: '' });
    const costed = await request(app).post(`/api/production/scripts/${created.id}/estimate-cost`);
    const takeover = await request(app).post(`/api/production/scripts/${created.id}/director-takeover`);

    expect(evaluated.status).toBe(200);
    expect(suggestionIds.length).toBeGreaterThan(0);
    expect(tuned.body.scriptPackage.viralCheck.approvalStatus).toBe('approved_finetuned');
    expect(costed.body.scriptPackage.costEstimate.finalEstimatedCostUsd).toBeGreaterThan(0);
    expect(takeover.body.scriptPackage.directorTakeover.takenOver).toBe(true);
    expect(takeover.body.scriptPackage.directorTakeover.dispatchedTaskIds).toHaveLength(2);
  });

  it('KNOWN GAP (ADR 0005): fine-tune overwrites the previous version', async () => {
    const created = (await generateDemoScript('movie')).body.scriptPackage;
    await request(app).post(`/api/production/scripts/${created.id}/evaluate`);

    const tuned = await request(app)
      .post(`/api/production/scripts/${created.id}/fine-tune`)
      .send({ acceptedSuggestionIds: [`sug-${created.id}-1`], customNote: '' });

    const packages = tuned.body.workspace.scriptPackages.filter((p: { id: string }) => p.id === created.id);
    expect(packages).toHaveLength(1);
    expect(packages[0].version).not.toBe(created.version);
  });

  it('KNOWN GAP (ADR 0005): Director Takeover auto-approves an unreviewed script', async () => {
    const created = (await generateDemoScript('movie')).body.scriptPackage;

    const takeover = await request(app).post(`/api/production/scripts/${created.id}/director-takeover`);

    expect(takeover.status).toBe(200);
    expect(takeover.body.scriptPackage.costEstimate.costApprovalStatus).toBe('approved_for_director');
  });
});
