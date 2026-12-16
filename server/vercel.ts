import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApp } from './app.ts';
import { loadServerConfig } from './config.ts';
import { openDatabase } from './db/client.ts';

/** Many copies may run at once, and Supabase's free plan allows few connections in total. */
const CONNECTIONS_PER_COPY = 5;

/** The app as one Vercel function. scripts/build-vercel.ts bundles this file. */
async function start(): Promise<Express> {
  // Vercel replaces X-Forwarded-For with the visitor's own address, so exactly one proxy is trusted.
  const config = loadServerConfig({ ...process.env, NODE_ENV: 'production', TRUST_PROXY_HOPS: '1' });
  if (config.storage.kind !== 'direct') {
    throw new Error('Vercel keeps no files: set SUPABASE_URL and SUPABASE_SECRET_KEY, and clear AIPOS_FILES_DIR.');
  }
  const page = fs.readFileSync(path.join(import.meta.dirname, 'index.html'), 'utf8');
  const database = await openDatabase(config.databaseLocation, { maxConnections: CONNECTIONS_PER_COPY });
  try {
    const { app } = await createApp({ ...config, db: database.db });
    // Served here, not as a static file, so the page keeps its security headers.
    app.get('*', (_req, res) => void res.type('html').send(page));
    return app;
  } catch (err) {
    await database.close();
    throw err;
  }
}

let starting: Promise<Express> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let app: Express;
  try {
    starting ??= start();
    app = await starting;
  } catch (err) {
    starting = undefined; // the next request tries again
    console.error('Failed to start AIPOS STUDIOS server:', err instanceof Error ? err.message : err);
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: 'AIPOS could not start. The reason is in the server log.' }));
    return;
  }
  app(req, res);
}
