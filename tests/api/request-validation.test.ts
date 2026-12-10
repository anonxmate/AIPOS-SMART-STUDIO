import { existsSync } from 'node:fs';
import request from 'supertest';
import type { Router } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditEvent } from '../../server/db/schema.ts';
import { apiRouter } from '../../server/routes/api.ts';
import { createAdminRouter } from '../../server/routes/admin.ts';
import { validationRouter } from '../../server/access/validation.ts';
import { createTestApp, OWNER, setUpOwner, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

interface RouteKey {
  method: string;
  path: string;
}

function writeRoutes(router: Router): RouteKey[] {
  const keys: RouteKey[] = [];
  for (const layer of router.stack as { route?: { path: string; methods: Record<string, boolean> } }[]) {
    if (!layer.route) continue;
    for (const method of Object.keys(layer.route.methods)) {
      if (['post', 'put', 'patch', 'delete'].includes(method)) keys.push({ method, path: layer.route.path });
    }
  }
  return keys;
}

/** Concrete URL for a route pattern, so the validation router can be asked whether it matches. */
function sampleUrl(path: string): string {
  return path.replace(/:action\(([^|)]+)[^)]*\)/, '$1').replace(/:[A-Za-z]+/g, 'sample-id');
}

describe('every write route has a request contract', () => {
  const validationRoutes = writeRoutes(validationRouter);
  const matches = (method: string, url: string) =>
    (validationRouter.stack as unknown as { route?: { methods: Record<string, boolean> }; match: (p: string) => boolean }[]).some(
      (layer) => layer.route?.methods[method] && layer.match(url)
    );

  it.each([...writeRoutes(apiRouter), ...writeRoutes(createAdminRouter({} as never, TEST_ORIGIN))])(
    '$method $path',
    ({ method, path }) => {
      expect(matches(method, sampleUrl(path))).toBe(true);
    }
  );

  it('does not match routes it has no contract for', () => {
    expect(validationRoutes.length).toBeGreaterThan(30);
    expect(matches('post', '/no/such/route')).toBe(false);
    expect(matches('delete', '/projects/sample-id')).toBe(false);
  });
});

describe('request validation', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it.each([
    ['post', '/api/projects', { title: 'Ok title', division: 'production', vertical: 'movie', budgetCapUsd: -5 }],
    ['post', '/api/projects', { title: 'Ok title', division: 'production', vertical: 'movie', budgetCapUsd: '500' }],
    ['patch', '/api/projects/proj-movie-01/ad-policy', { enabled: 'yes' }],
    ['put', '/api/brain/distribution/know-1', { targetDivisions: ['Everywhere'], targetEngines: [] }],
    ['post', '/api/production/faceless/topics/ftop-01/advance', { nextStep: 'Launch Rockets' }],
    ['post', '/api/production/campaigns/cmp-01/update', { status: 'shipped' }],
    ['post', '/api/brain/feed', { title: 'Big', inputType: 'text', content: 'x'.repeat(50_001) }],
    ['post', '/api/tasks/tsk-101/control', {}],
  ])('rejects %s %s with %o', async (method, url, body) => {
    const owner = await setUpOwner(ctx);

    const res = await (owner as unknown as Record<string, (u: string) => request.Test>)[method](url).send(body);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_REQUEST');
  });

  it('rejects a body that is not an object', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/approvals/appr-1/decision').set('Content-Type', 'application/json').send('["approved"]');

    expect(res.status).toBe(400);
  });

  it('drops unknown fields instead of passing them to the store', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner
      .post('/api/projects')
      .send({ title: 'Clean Project', division: 'production', vertical: 'movie', id: 'proj-hijack', spentUsd: 99999 });

    expect(res.status).toBe(201);
    expect(res.body.project.id).not.toBe('proj-hijack');
    expect(res.body.project.spentUsd).toBe(0);
  });

  it('treats null optional fields as unset, as before', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner
      .post('/api/projects')
      .send({ title: 'Null Fields', division: 'clipping', vertical: 'universal-clipping', budgetCapUsd: null, summary: null });

    expect(res.status).toBe(201);
    expect(res.body.project.budgetCapUsd).toBe(500);
  });

  it('keeps the friendly message for a known field', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/production/scripts/generate').send({ projectId: 'proj-movie-01', vertical: 'opera' });

    expect(res.body.error).toMatch(/Vertical must be movie/);
  });
});

describe('two-step sign-in events are audited', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function actions() {
    const rows = await ctx.database.db.select({ action: auditEvent.action, outcome: auditEvent.outcome }).from(auditEvent);
    return rows.map((r) => `${r.action}:${r.outcome}`);
  }

  it('records setup, accepted and rejected codes, and blocked changes', async () => {
    const owner = await setUpOwner(ctx);
    await owner.post('/api/auth/two-factor/disable').set('Origin', TEST_ORIGIN).send({ password: OWNER.password });
    const agent = request.agent(ctx.app);
    await agent.post('/api/auth/sign-in/email').set('Origin', TEST_ORIGIN).send(OWNER);
    await agent.post('/api/auth/two-factor/verify-totp').set('Origin', TEST_ORIGIN).send({ code: '000000' });

    const recorded = await actions();

    expect(recorded).toEqual(
      expect.arrayContaining([
        'MFA_SETUP_STARTED:allowed',
        'MFA_CODE_ACCEPTED:allowed',
        'MFA_CHANGE_BLOCKED:denied',
        'MFA_CODE_REJECTED:denied',
      ])
    );
  });
});

it('no longer ships the internal spec PDFs as public web files', () => {
  expect(existsSync('public/assets/aistudio')).toBe(false);
  expect(existsSync('docs/specs/AIPOS_Studios_Master_Development_Prompt_v1.0_e58b7a9f.pdf')).toBe(true);
});
