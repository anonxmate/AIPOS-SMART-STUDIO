import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from './server/app.ts';
import { loadServerConfig } from './server/config.ts';
import { openDatabase } from './server/db/client.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const config = loadServerConfig(process.env, process.argv);
  const database = await openDatabase(config.databaseLocation);
  console.log(`AIPOS database ready (${database.kind}).`);

  const { app } = await createApp({
    db: database.db,
    isProduction: config.isProduction,
    authSecret: config.authSecret,
    baseURL: config.baseURL,
    trustedOrigins: config.trustedOrigins,
    setupToken: config.setupToken,
    trustProxyHops: config.trustProxyHops,
    storage: config.storage,
    maxUploadBytes: config.maxUploadBytes,
    signInCodes: config.signInCodes,
  });

  if (config.isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      // AIPOS_HMR=off lets a second dev server (such as the browser tests) run beside the
      // usual one without both claiming Vite's live-reload port.
      server: { middlewareMode: true, hmr: process.env.AIPOS_HMR === 'off' ? false : undefined },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Without sign-in codes the password is the only lock, so other devices must not reach the app.
  const host = config.signInCodes ? '0.0.0.0' : '127.0.0.1';
  if (!config.signInCodes) console.warn('Two-step sign-in is OFF for this run. Only this computer can open the app.');
  const server = app.listen(config.port, host, () => {
    console.log(`AIPOS STUDIOS server listening on http://${host}:${config.port}`);
  });

  const shutdown = () => {
    server.close(() => {
      database.close().finally(() => process.exit(0));
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start AIPOS STUDIOS server:', err);
  process.exit(1);
});
