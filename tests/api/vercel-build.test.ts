import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildVercelOutput } from '../../scripts/build-vercel.ts';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

type Handler = (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>;

const ORIGIN = 'https://aipos.example.test';
const SETTINGS = {
  BETTER_AUTH_URL: ORIGIN,
  BETTER_AUTH_SECRET: 'test-secret-that-is-at-least-32-characters-long',
  SUPABASE_URL: 'https://files.example.test',
  SUPABASE_SECRET_KEY: 'test-only',
  AIPOS_FILES_DIR: '',
  AIPOS_SETUP_TOKEN: '',
};

/** Built and run outside the project folder, so a package missing from the bundle is noticed. */
let work: string;
let server: http.Server;
const out = (...parts: string[]) => path.join(work, 'output', ...parts);

beforeAll(async () => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), 'aipos-vercel-'));
  const web = path.join(work, 'web');
  fs.mkdirSync(path.join(web, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(web, 'index.html'), '<title>AIPOS test page</title>');
  fs.writeFileSync(path.join(web, 'assets', 'app.js'), 'export {};');
  await buildVercelOutput(web, out());
  const { default: handler } = (await import(pathToFileURL(out('functions', 'server.func', 'index.mjs')).href)) as { default: Handler };
  server = http.createServer(handler);
});

afterAll(() => {
  server?.close();
  vi.unstubAllEnvs();
  fs.rmSync(work, { recursive: true, force: true });
});

const useSettings = (settings: Record<string, string>) => {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
};

it('leaves the page out of the static files, where it would lose its security headers', () => {
  expect(fs.existsSync(out('static', 'assets', 'app.js'))).toBe(true);
  expect(fs.existsSync(out('static', 'index.html'))).toBe(false);
  expect(fs.readdirSync(out('functions', 'server.func', 'migrations'))).toContain('meta');
});

it('says it could not start, without the reason, when settings are missing or wrong', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const wrong of [{ DATABASE_URL: '' }, { DATABASE_URL: 'postgresql://u:hidden@db.example.test/x' }, { SUPABASE_URL: '', AIPOS_FILES_DIR: work }]) {
    useSettings({ ...SETTINGS, DATABASE_URL: 'postgresql://u:p@localhost:1/x', ...wrong });
    const res = await request(server).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'AIPOS could not start. The reason is in the server log.' });
  }
});

/** The built function against a real PostgreSQL: CI only. */
describe.skipIf(!process.env.TEST_DATABASE_URL)('the built function', () => {
  // Settings are reset after every test (unstubEnvs), so each test sets them again.
  beforeEach(() => useSettings({ ...SETTINGS, DATABASE_URL: process.env.TEST_DATABASE_URL! }));

  it('starts after an earlier failed start and answers', async () => {
    expect((await request(server).get('/api/health')).status).toBe(200);
    expect((await request(server).get('/api/workspace')).status).toBe(401);
  });

  it('serves the page with its security headers on any address', async () => {
    const res = await request(server).get('/projects/some-project');
    expect(res.status).toBe(200);
    expect(res.text).toContain('AIPOS test page');
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['content-security-policy']).toContain('https://files.example.test');
  });

  it('limits password guesses by the address Vercel reports', async () => {
    const guess = (address: string) =>
      request(server)
        .post('/api/auth/sign-in/email')
        .set('Origin', ORIGIN)
        .set('X-Forwarded-For', address)
        .send({ email: 'nobody@aipos.test', password: 'not-the-right-password' });

    const seen: number[] = [];
    for (let i = 0; i < 4; i += 1) seen.push((await guess('198.51.100.1')).status);

    expect(seen).toEqual([401, 401, 401, 429]);
    expect((await guess('198.51.100.2')).status).toBe(401);
  });
});
