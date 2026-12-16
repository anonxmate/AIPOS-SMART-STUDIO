import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { DEFAULT_WORKSPACE_ID, ensureWorkspace } from '../../server/access/directory.ts';
import { createBackup, restoreBackup } from '../../server/backup/backup.ts';
import { dumpDatabase } from '../../server/backup/databaseDump.ts';
import { openDatabase } from '../../server/db/client.ts';
import { WorkspacePersistence } from '../../server/persistence/workspaceState.ts';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createFreshSeed } from '../../server/store.ts';

vi.setConfig({ testTimeout: 90_000 });

/** In CI both databases are a real PostgreSQL; the proof inside createBackup is PGlite, so all pairs are covered. */
it('a backup of one database server restores identically on another', async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'aipos-backup-pg-'));
  const source = await openDatabase(process.env.TEST_DATABASE_URL || 'memory://');
  const target = await openDatabase(process.env.TEST_RESTORE_DATABASE_URL || 'memory://');
  const storage = new LocalFileStorage(path.join(work, 'files'));
  const passphrase = 'a long test-only passphrase';
  try {
    await ensureWorkspace(source.db);
    await new WorkspacePersistence(source.db, DEFAULT_WORKSPACE_ID, createFreshSeed).current();
    await source.db.execute(
      sql`insert into audit_event (workspace_id, actor_label, role, action, scope, outcome, detail, correlation_id)
          values (${DEFAULT_WORKSPACE_ID}, 'Zażółć 🎬', 'r', 'A', 's', 'allowed', ${'quotes " \\ and\nlines'}, 'c')`
    );

    const made = await createBackup({ db: source.db, storage, authSecret: 'x'.repeat(40), passphrase, folder: work });
    await restoreBackup({ from: made.folder, passphrase, db: target.db, storage });

    expect((await dumpDatabase(target.db)).tables).toEqual((await dumpDatabase(source.db)).tables);
  } finally {
    await source.close();
    await target.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
});
