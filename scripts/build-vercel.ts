/**
 * Writes the app in Vercel's Build Output format: web files for its CDN and one function for the
 * rest. Usage: npm run build:vercel (runs the web build first). Deploys nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(import.meta.dirname, '..');
const MAX_SECONDS = 60;

export async function buildVercelOutput(webDir: string, outDir: string): Promise<void> {
  const functionDir = path.join(outDir, 'functions', 'server.func');
  const staticDir = path.join(outDir, 'static');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(functionDir, { recursive: true });

  await build({
    entryPoints: [path.join(ROOT, 'server', 'vercel.ts')],
    outfile: path.join(functionDir, 'index.mjs'),
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    define: { 'process.env.NODE_ENV': '"production"' },
    // The local database is never opened on Vercel; pg-native is optional.
    external: ['@electric-sql/pglite', 'drizzle-orm/pglite', 'drizzle-orm/pglite/migrator', 'pg-native'],
    // Bundled CommonJS packages still call require() for Node's own modules.
    banner: { js: "import { createRequire as aiposCreateRequire } from 'node:module'; const require = aiposCreateRequire(import.meta.url);" },
    logLevel: 'warning',
  });

  fs.cpSync(path.join(ROOT, 'server', 'db', 'migrations'), path.join(functionDir, 'migrations'), { recursive: true });
  fs.cpSync(webDir, staticDir, { recursive: true });
  // Out of the CDN's reach: the function serves the page, with its security headers.
  fs.renameSync(path.join(staticDir, 'index.html'), path.join(functionDir, 'index.html'));

  const writeJson = (file: string, value: unknown) => fs.writeFileSync(file, JSON.stringify(value, null, 2));
  writeJson(path.join(functionDir, '.vc-config.json'), {
    runtime: 'nodejs22.x',
    handler: 'index.mjs',
    launcherType: 'Nodejs',
    shouldAddHelpers: false,
    supportsResponseStreaming: true,
    maxDuration: MAX_SECONDS,
  });
  writeJson(path.join(outDir, 'config.json'), {
    version: 3,
    routes: [
      { src: '/(.*)', headers: { 'X-Content-Type-Options': 'nosniff' }, continue: true },
      { handle: 'filesystem' },
      { src: '/(.*)', dest: '/server' },
    ],
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await buildVercelOutput(path.join(ROOT, 'dist'), path.join(ROOT, '.vercel', 'output'));
  process.stdout.write('Vercel build written to .vercel/output\n');
}
