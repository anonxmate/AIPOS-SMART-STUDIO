/**
 * Proves that file storage works with the current settings, by sending one small file through the
 * same steps the app uses and then removing it. Never prints keys. Usage: npm run storage:check
 * See docs/operations/supabase-setup.md.
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import { resolveStorage } from '../server/config.ts';

const storage = resolveStorage(process.env, false);
if (storage.kind !== 'direct') {
  process.stdout.write('SUPABASE_URL is not set, so files are kept on this machine. Nothing to check.\n');
  process.exit(0);
}

const key = crypto.randomUUID();
const bytes = Buffer.from(`AIPOS storage check ${key}`);
const bucket = process.env.SUPABASE_FILES_BUCKET?.trim() || 'aipos-files';
const step = (text: string) => process.stdout.write(`ok  ${text}\n`);
const must = (passed: boolean, problem: string) => {
  if (!passed) throw new Error(problem);
};

let stored = false;
try {
  const uploadUrl = await storage.createUploadUrl(key);
  step('created an upload link');

  const preflight = await fetch(uploadUrl, {
    method: 'OPTIONS',
    headers: { Origin: 'https://aipos.example', 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type' },
  });
  must(preflight.ok && preflight.headers.has('access-control-allow-origin'), 'Browsers are not allowed to upload here (CORS).');
  step('browsers may use it');

  const put = (body: Buffer, extra: Record<string, string> = {}) =>
    fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream', ...extra },
      body: new Uint8Array(body),
    });
  const sent = await put(bytes);
  must(sent.ok, `Upload failed with status ${sent.status}: ${await sent.text()}`);
  stored = true;
  step('uploaded a file without any key');

  const replaced = [await put(Buffer.from('replaced')), await put(Buffer.from('forced'), { 'x-upsert': 'true' })];
  must(!replaced.some((r) => r.ok), 'The same link replaced the stored file. It must not.');
  step('the link cannot replace the file');

  const file = await storage.inspect(key, 1024);
  must(file?.sha256 === crypto.createHash('sha256').update(bytes).digest('hex'), 'The file read back is not the file sent.');
  step('read the same file back');

  const open = await fetch(`${storage.browserOrigin}/storage/v1/object/public/${bucket}/${key}`);
  must(!open.ok, `The bucket "${bucket}" is public: anyone could read files. Make it private.`);
  step('strangers cannot read it');

  const download = await fetch(await storage.createDownloadUrl(key, 'check é.txt'));
  must(download.ok && Buffer.from(await download.arrayBuffer()).equals(bytes), 'The download link did not return the file.');
  must((download.headers.get('content-disposition') ?? '').startsWith('attachment'), 'Files do not download as attachments.');
  step('downloaded it through a short-lived link');
} catch (err) {
  process.stderr.write(`FAILED  ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
} finally {
  if (stored) {
    await storage.remove(key);
    step('removed the test file');
  }
}
if (!process.exitCode) process.stdout.write('Storage check passed.\n');
