import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

export const FAKE_SECRET_KEY = 'sb_secret_test-only';
export const BUCKET = 'aipos-files';

/**
 * Stand-in for Supabase Storage with the endpoints AIPOS uses, as the official client calls them.
 * It shows our side is right; `npm run storage:check` proves the same steps on a real project.
 */
export async function startFakeSupabase() {
  const objects = new Map<string, Buffer>();
  const tokens = new Map<string, string>();
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (req.method === 'OPTIONS') {
        res.writeHead(200, { 'Access-Control-Allow-Methods': 'GET,PUT,POST', 'Access-Control-Allow-Headers': 'content-type' });
        return res.end();
      }
      const body = Buffer.concat(chunks);
      const url = new URL(req.url ?? '', 'http://fake');
      const path = url.pathname.replace('/storage/v1', '');
      const reply = (status: number, data: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
      };
      const key = path.split('/').at(-1) ?? '';
      const tokenOk = tokens.get(url.searchParams.get('token') ?? '') === path;
      const signed = (target: string) => {
        const token = crypto.randomUUID();
        tokens.set(token, target);
        return `${target}?token=${token}`;
      };

      if (req.method === 'PUT' && path.startsWith(`/object/upload/sign/${BUCKET}/`)) {
        if (!tokenOk) return reply(400, { statusCode: '403', error: 'Unauthorized', message: 'invalid token' });
        if (objects.has(key)) return reply(400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
        objects.set(key, body);
        return reply(200, { Key: key });
      }
      if (req.method === 'GET' && path.startsWith(`/object/sign/${BUCKET}/`)) {
        if (!tokenOk) return reply(400, { statusCode: '403', error: 'Unauthorized', message: 'invalid token' });
        const name = url.searchParams.get('download');
        res.writeHead(200, name ? { 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}` } : {});
        return res.end(objects.get(key));
      }
      if (req.headers.apikey !== FAKE_SECRET_KEY || req.headers.authorization) {
        return reply(400, { statusCode: '403', error: 'Unauthorized', message: 'wrong key or header' });
      }
      if (req.method === 'POST' && path.startsWith('/object/upload/sign/')) return reply(200, { url: signed(path) });
      if (req.method === 'POST' && path.startsWith('/object/sign/')) return reply(200, { signedURL: signed(path) });
      if (req.method === 'POST' && path === `/object/list/${BUCKET}`) {
        return reply(200, [...objects.keys()].map((name) => ({ name, created_at: new Date().toISOString() })));
      }
      if (req.method === 'POST' && path === `/object/${BUCKET}/${key}`) {
        if (objects.has(key)) return reply(400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
        objects.set(key, body);
        return reply(200, { Id: key, Key: key });
      }
      if (req.method === 'DELETE' && path === `/object/${BUCKET}`) {
        for (const p of (JSON.parse(body.toString()) as { prefixes: string[] }).prefixes) objects.delete(p);
        return reply(200, []);
      }
      if (req.method === 'GET' && path.startsWith('/object/') && objects.has(key)) {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
        return res.end(objects.get(key));
      }
      return reply(400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    objects,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
