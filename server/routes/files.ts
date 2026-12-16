import { Router } from 'express';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { UPLOAD_TYPES } from '../../src/lib/uploadTypes.ts';
import { currentPrincipal } from '../access/requestContext.ts';
import { projectRecords, scopedSnapshot } from '../access/scopeSnapshot.ts';
import { FileTooLargeError, type FileStorage, type StoredFile } from '../storage/fileStorage.ts';
import { aiposStore } from '../store.ts';

const FILE_NAME_HEADER = 'X-AIPOS-File-Name';
const MAX_UPLOADS_AT_ONCE_PER_USER = 3;
const MAX_STORED_BYTES_PER_PROJECT = 20 * 1024 ** 3;

const extensionOf = (name: string) => name.slice(name.lastIndexOf('.') + 1).toLowerCase();

const fileName = z
  .string()
  .trim()
  .min(1)
  .max(150)
  // No control characters, path separators, characters Windows forbids, or text-direction marks,
  // which can make "gpj.exe" read as "exe.jpg".
  .regex(/^[^\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069/\\:*?"<>|]+$/)
  .refine((name) => name.includes('.') && Object.hasOwn(UPLOAD_TYPES, extensionOf(name)));

function decodeName(header: string | undefined): string | undefined {
  try {
    return fileName.safeParse(decodeURIComponent(header ?? '')).data;
  } catch {
    return undefined; // malformed percent-encoding
  }
}

/**
 * Receives the bytes of an upload. Mounted after the access checks but before saveBeforeReply:
 * changes are saved one at a time, so a slow upload inside that queue would hold up everyone.
 */
export function createUploadReceiver(
  storage: FileStorage,
  maxBytes: number,
  /** Whether a saved asset uses this file. */
  isRecorded: (key: string) => Promise<boolean>
): Router {
  const router = Router();
  const active = new Map<string, number>();
  router.post('/projects/:id/assets', async (req, res, next) => {
    if (!req.is('application/octet-stream')) {
      res.status(415).json({ error: 'Send the file itself as application/octet-stream.' });
      return;
    }
    const name = decodeName(req.get(FILE_NAME_HEADER));
    if (!name) {
      res.status(400).json({
        error: `File name is missing, too long, or not an accepted type. Accepted: ${Object.keys(UPLOAD_TYPES).join(', ')}.`,
      });
      return;
    }
    const tooLarge = () =>
      res
        .status(413)
        .set('Connection', 'close')
        .json({ error: `File is too large. The limit is ${Math.floor(maxBytes / (1024 * 1024))} MB.` });
    if (Number(req.get('Content-Length')) > maxBytes) {
      tooLarge();
      return;
    }

    const projectId = String(req.params.id);
    const storedBytes = aiposStore
      .getSnapshot()
      .assets.reduce((sum, a) => (a.projectId === projectId ? sum + (a.sizeBytes ?? 0) : sum), 0);
    if (storedBytes >= MAX_STORED_BYTES_PER_PROJECT) {
      res.status(413).set('Connection', 'close').json({ error: 'This project has used all of its file space.' });
      return;
    }
    const userId = currentPrincipal()?.userId ?? '';
    const running = active.get(userId) ?? 0;
    if (running >= MAX_UPLOADS_AT_ONCE_PER_USER) {
      res.status(429).set('Connection', 'close').json({ error: 'Too many uploads at once. Wait for one to finish.' });
      return;
    }
    active.set(userId, running + 1);

    let file: StoredFile;
    try {
      file = await storage.receive(req, maxBytes);
    } catch (err) {
      if (err instanceof FileTooLargeError) tooLarge();
      else if (!req.destroyed || req.complete) next(err);
      return;
    } finally {
      const left = (active.get(userId) ?? 1) - 1;
      if (left > 0) active.set(userId, left);
      else active.delete(userId);
    }
    // Any ending without a saved record (refused, save failed, client gone) must not leave the file behind.
    // shortcut: a client that leaves during a save that then fails leaves one unlisted file; sweep them with the backup work.
    const discard = () => {
      if (res.statusCode === 201) return;
      // The database can save and then lose the connection before saying so: look before deleting.
      isRecorded(file.key)
        .then((recorded) => (recorded ? undefined : storage.remove(file.key)))
        .catch((err: unknown) => console.error(`[files] could not remove ${file.key}:`, err));
    };
    if (res.closed) {
      discard();
      return;
    }
    res.once('close', discard);
    if (file.sizeBytes === 0) {
      res.status(400).json({ error: 'The file is empty.' });
      return;
    }
    res.locals.upload = { name, file };
    next();
  });
  return router;
}

export function createFilesRouter(storage: FileStorage): Router {
  const router = Router();

  router.post('/projects/:id/assets', (req, res) => {
    // The client left while waiting its turn, so the bytes are already removed.
    if (res.closed) return;
    const { name, file } = res.locals.upload as { name: string; file: StoredFile };
    const asset = aiposStore.addUploadedAsset(String(req.params.id), {
      name,
      type: UPLOAD_TYPES[extensionOf(name)],
      format: extensionOf(name).toUpperCase(),
      uploadedBy: currentPrincipal()?.name ?? 'Unknown',
      file,
    });
    if (!asset) {
      res.status(404).json({ error: 'Not found.' });
      return;
    }
    res.status(201).json({ asset, workspace: scopedSnapshot() });
  });

  router.get('/projects/:id/assets/:assetId/file', async (req, res, next) => {
    try {
      const asset = projectRecords(scopedSnapshot(), String(req.params.id))?.assets.find((a) => a.id === req.params.assetId);
      if (!asset?.sha256) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
      // Always a download, never shown in the page, so an uploaded file cannot run as part of the app.
      res.attachment(asset.name);
      res.set({
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(asset.sizeBytes),
        'Cache-Control': 'private, no-store',
      });
      await pipeline(storage.open(asset.storageKey), res);
    } catch (err) {
      if (res.headersSent || res.destroyed) return; // download cut off part-way
      for (const header of ['Content-Disposition', 'Content-Type', 'Content-Length']) res.removeHeader(header);
      next(err);
    }
  });

  return router;
}
