import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { UPLOAD_TYPES } from '../../src/lib/uploadTypes.ts';
import { afterReply, keepAwakeFor } from '../afterReply.ts';
import { currentPrincipal } from '../access/requestContext.ts';
import { projectRecords, scopedSnapshot } from '../access/scopeSnapshot.ts';
import { fileExtension, uploadFileName } from '../contracts/apiRequests.ts';
import { FileTooLargeError, type FileStorage, type StoredFile } from '../storage/fileStorage.ts';
import { issueTicket, readTicket } from '../storage/uploadTicket.ts';
import { aiposStore } from '../store.ts';

const FILE_NAME_HEADER = 'X-AIPOS-File-Name';
/** Per server on purpose: it protects this server's connections and memory. Totals are limited in app.ts, for all servers. */
const MAX_UPLOADS_AT_ONCE_PER_USER = 3;
const MAX_STORED_BYTES_PER_PROJECT = 20 * 1024 ** 3;
const NO_SPACE = 'This project has used all of its file space.';
/** Supabase upload links last two hours; a ticket is of no use after that. */
const TICKET_MS = 2 * 60 * 60 * 1000;

function decodeName(header: string | undefined): string | undefined {
  try {
    return uploadFileName.safeParse(decodeURIComponent(header ?? '')).data;
  } catch {
    return undefined; // malformed percent-encoding
  }
}

const currentUserId = () => currentPrincipal()?.userId ?? '';

function projectHasSpace(projectId: string, incomingBytes: number): boolean {
  const storedBytes = aiposStore
    .getSnapshot()
    .assets.reduce((sum, a) => (a.projectId === projectId ? sum + (a.sizeBytes ?? 0) : sum), 0);
  return storedBytes + incomingBytes <= MAX_STORED_BYTES_PER_PROJECT;
}

interface UploadReceiverOptions {
  storage: FileStorage;
  maxBytes: number;
  ticketSecret: string;
  /** Whether a saved asset uses this file. */
  isRecorded: (key: string) => Promise<boolean>;
}

/**
 * Gets an uploaded file stored and measured. Mounted after the access checks but before
 * saveBeforeReply: changes are saved one at a time, so a slow file inside that queue would hold up
 * everyone. Local disk takes the bytes here. Supabase gets them straight from the browser:
 * `uploads` hands out a link and a ticket, and `complete` reads the file back before recording it.
 */
export function createUploadReceiver({ storage, maxBytes, ticketSecret, isRecorded }: UploadReceiverOptions): Router {
  const router = Router();
  const active = new Map<string, number>();

  // "Connection: close" because the rest of a refused body is never read.
  const refuse = (res: Response, status: number, error: string) => res.status(status).set('Connection', 'close').json({ error });
  const tooLarge = (res: Response) => refuse(res, 413, `File is too large. The limit is ${Math.floor(maxBytes / (1024 * 1024))} MB.`);
  const noSpace = (res: Response) => refuse(res, 413, NO_SPACE);

  /** Runs `work` unless this person already has too many uploads going. Undefined means refused. */
  async function withSlot<T>(res: Response, work: () => Promise<T>): Promise<T | undefined> {
    const userId = currentUserId();
    const running = active.get(userId) ?? 0;
    if (running >= MAX_UPLOADS_AT_ONCE_PER_USER) {
      refuse(res, 429, 'Too many uploads at once. Wait for one to finish.');
      return undefined;
    }
    active.set(userId, running + 1);
    try {
      return await work();
    } finally {
      const left = (active.get(userId) ?? 1) - 1;
      if (left > 0) active.set(userId, left);
      else active.delete(userId);
    }
  }

  const removeFile = (key: string) =>
    storage.remove(key).catch((err: unknown) => console.error(`[files] could not remove ${key}:`, err));

  /**
   * Passes a stored file on to be recorded. Any ending without a saved record (refused, save
   * failed, client gone) must not leave the file behind.
   * shortcut: a client that leaves during a save that then fails, or never completes a direct
   * upload, leaves an unlisted file; sweep them with the backup work.
   */
  function handOver(res: Response, next: () => void, name: string, file: StoredFile) {
    const discard = () => {
      if (res.statusCode === 201) return undefined;
      // The database can save and then lose the connection before saying so: look before deleting.
      return isRecorded(file.key)
        .then((recorded) => (recorded ? undefined : removeFile(file.key)))
        .catch((err: unknown) => console.error(`[files] could not check ${file.key}:`, err));
    };
    if (res.closed) {
      keepAwakeFor(Promise.resolve(discard()));
      return;
    }
    afterReply(res, discard);
    if (file.sizeBytes === 0) {
      res.status(400).json({ error: 'The file is empty.' });
      return;
    }
    res.locals.upload = { name, file };
    next();
  }

  router.post('/projects/:id/assets/uploads', async (req, res, next) => {
    const { name, sizeBytes } = req.body as { name: string; sizeBytes: number };
    const projectId = String(req.params.id);
    if (sizeBytes > maxBytes) return void tooLarge(res);
    if (!projectHasSpace(projectId, sizeBytes)) return void noSpace(res);
    if (storage.kind === 'local') return void res.json({ uploadUrl: null });
    try {
      const key = crypto.randomUUID();
      const uploadUrl = await storage.createUploadUrl(key);
      const ticket = issueTicket({ key, projectId, userId: currentUserId(), name, expiresAt: Date.now() + TICKET_MS }, ticketSecret);
      res.json({ uploadUrl, ticket });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects/:id/assets/complete', async (req, res, next) => {
    if (storage.kind !== 'direct') return void refuse(res, 400, 'Send the file itself to this server.');
    const ticket = readTicket((req.body as { ticket: string }).ticket, ticketSecret);
    if (!ticket || ticket.projectId !== req.params.id || ticket.userId !== currentUserId()) {
      return void refuse(res, 400, 'This upload has expired or is not yours. Upload the file again.');
    }
    try {
      if (await isRecorded(ticket.key)) return void refuse(res, 409, 'This upload is already recorded.');
      const file = await withSlot(res, () => storage.inspect(ticket.key, maxBytes));
      if (file === undefined) return;
      if (file === null) return void refuse(res, 400, 'The file has not arrived. Upload it again.');
      handOver(res, next, ticket.name, file);
    } catch (err) {
      if (!(err instanceof FileTooLargeError)) return void next(err);
      await removeFile(ticket.key);
      tooLarge(res);
    }
  });

  router.post('/projects/:id/assets', async (req, res, next) => {
    if (storage.kind !== 'local') return void refuse(res, 400, 'Files go straight to storage. Start an upload first.');
    if (!req.is('application/octet-stream')) return void refuse(res, 415, 'Send the file itself as application/octet-stream.');
    const name = decodeName(req.get(FILE_NAME_HEADER));
    if (!name) {
      return void refuse(res, 400, `File name is missing, too long, or not an accepted type. Accepted: ${Object.keys(UPLOAD_TYPES).join(', ')}.`);
    }
    const declaredBytes = Number(req.get('Content-Length')) || 0;
    if (declaredBytes > maxBytes) return void tooLarge(res);
    if (!projectHasSpace(String(req.params.id), declaredBytes)) return void noSpace(res);
    try {
      const file = await withSlot(res, () => storage.receive(req, maxBytes));
      if (file) handOver(res, next, name, file);
    } catch (err) {
      if (err instanceof FileTooLargeError) tooLarge(res);
      else if (!req.destroyed || req.complete) next(err);
    }
  });

  return router;
}

export function createFilesRouter(storage: FileStorage): Router {
  const router = Router();

  const recordUpload = (req: Request, res: Response) => {
    // The client left while waiting its turn, so the bytes are already removed.
    if (res.closed) return;
    const { name, file } = res.locals.upload as { name: string; file: StoredFile };
    if (aiposStore.getSnapshot().assets.some((a) => a.storageKey === file.key)) {
      res.status(409).json({ error: 'This upload is already recorded.' });
      return;
    }
    // Again, with the real size and inside the save queue, so uploads side by side cannot pass together.
    if (!projectHasSpace(String(req.params.id), file.sizeBytes)) {
      res.status(413).json({ error: NO_SPACE });
      return;
    }
    const asset = aiposStore.addUploadedAsset(String(req.params.id), {
      name,
      type: UPLOAD_TYPES[fileExtension(name)],
      format: fileExtension(name).toUpperCase(),
      uploadedBy: currentPrincipal()?.name ?? 'Unknown',
      file,
    });
    if (!asset) {
      res.status(404).json({ error: 'Not found.' });
      return;
    }
    res.status(201).json({ asset, workspace: scopedSnapshot() });
  };
  router.post('/projects/:id/assets', recordUpload);
  router.post('/projects/:id/assets/complete', recordUpload);

  router.get('/projects/:id/assets/:assetId/file', async (req, res, next) => {
    try {
      const asset = projectRecords(scopedSnapshot(), String(req.params.id))?.assets.find((a) => a.id === req.params.assetId);
      if (!asset?.sha256) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
      res.set('Cache-Control', 'private, no-store');
      if (storage.kind === 'direct') {
        res.redirect(302, await storage.createDownloadUrl(asset.storageKey, asset.name));
        return;
      }
      const file = await storage.read(asset.storageKey);
      if (!file) {
        console.error(`[files] ${asset.storageKey} is recorded but not in storage`);
        res.status(404).json({ error: 'This file is missing from storage.' });
        return;
      }
      // Always a download, never shown in the page, so an uploaded file cannot run as part of the app.
      res.attachment(asset.name);
      res.set({ 'Content-Type': 'application/octet-stream', 'Content-Length': String(asset.sizeBytes) });
      await pipeline(file, res);
    } catch (err) {
      if (res.headersSent || res.destroyed) return; // download cut off part-way
      for (const header of ['Content-Disposition', 'Content-Type', 'Content-Length']) res.removeHeader(header);
      next(err);
    }
  });

  return router;
}
