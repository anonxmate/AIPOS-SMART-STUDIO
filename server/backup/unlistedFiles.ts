import { eq } from 'drizzle-orm';
import type { AssetRecord } from '../../src/types/aipos.ts';
import type { AiposDatabase } from '../db/client.ts';
import { workspaceRecord } from '../db/schema.ts';
import type { FileStorage } from '../storage/fileStorage.ts';

/** Well past the two hours an upload may take, so a file still on its way is never counted. */
const OLD_ENOUGH_MS = 24 * 60 * 60 * 1000;

/**
 * Stored files that no record lists, such as uploads that were never finished. Only reports them:
 * after restoring an older backup, newer files that matter look exactly the same.
 */
export async function findUnlistedFiles(db: AiposDatabase, storage: FileStorage): Promise<{ key: string; storedAt: Date }[]> {
  const stored = await storage.list(); // before the records, so a file recorded meanwhile is seen as listed
  const assets = await db.select({ data: workspaceRecord.data }).from(workspaceRecord).where(eq(workspaceRecord.collection, 'assets'));
  const listed = new Set(assets.map((a) => (a.data as AssetRecord).storageKey));
  return stored.filter((f) => !listed.has(f.key) && Date.now() - f.storedAt.getTime() > OLD_ENOUGH_MS);
}
