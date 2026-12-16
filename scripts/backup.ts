/**
 * Backups. See docs/operations/backup-and-restore.md before restoring.
 *
 *   npm run backup                             make one, and prove it by restoring it into memory
 *   npm run backup:verify -- --from <folder>   prove an existing one again; changes nothing
 *   npm run backup:restore -- --from <folder>  put one into the configured, EMPTY database
 *   npm run files:unlisted                     show stored files no record lists; deletes nothing
 *
 * A local database allows one process at a time, so stop AIPOS first (not needed for verify).
 */
import 'dotenv/config';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createBackup, restoreBackup, verifyBackup } from '../server/backup/backup.ts';
import { findUnlistedFiles } from '../server/backup/unlistedFiles.ts';
import { existingAuthSecret, resolveStorage, saveDevAuthSecret } from '../server/config.ts';
import { openDatabase, resolveDatabaseLocation, type DatabaseHandle } from '../server/db/client.ts';

const say = (text: string) => process.stdout.write(`${text}\n`);
const isProduction = process.env.NODE_ENV === 'production';

function passphrase(): string {
  const value = process.env.AIPOS_BACKUP_PASSPHRASE;
  if (!value) throw new Error('Set AIPOS_BACKUP_PASSPHRASE in .env first. See docs/operations/backup-and-restore.md.');
  return value;
}

function reportMissing(missing: readonly string[]) {
  if (missing.length === 0) return;
  say(`WARNING: ${missing.length} file(s) were missing or damaged in storage and are not in this backup:`);
  for (const name of missing) say(`  - ${name}`);
  process.exitCode = 1;
}

async function withDatabase(work: (handle: DatabaseHandle) => Promise<void>) {
  const handle = await openDatabase(resolveDatabaseLocation());
  try {
    await work(handle);
  } finally {
    await handle.close();
  }
}

/** Two-step sign-in works only with the secret the backup was made with, so a different one stops the restore. */
function checkAuthSecret(fromBackup: string) {
  const current = existingAuthSecret();
  if (current === fromBackup) return;
  if (current) {
    throw new Error(
      'This machine uses a different auth secret from the backup. Set BETTER_AUTH_SECRET to the original, or on a development machine move .data away, and run again.'
    );
  }
  if (isProduction) throw new Error('Set BETTER_AUTH_SECRET to the one this backup was made with, and run again.');
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { from: { type: 'string' } },
});

function from(): string {
  if (!values.from) throw new Error('Say which backup: -- --from <folder>');
  return path.resolve(values.from);
}

const commands: Record<string, () => Promise<void>> = {
  create: async () => {
    const secret = passphrase(); // before the database is opened
    await withDatabase(async ({ db }) => {
      const authSecret = existingAuthSecret();
      if (!authSecret) throw new Error('No auth secret found, so there is nothing to back up here yet.');
      const made = await createBackup({
        db,
        storage: resolveStorage(process.env, isProduction),
        authSecret,
        passphrase: secret,
        folder: path.resolve(process.env.AIPOS_BACKUP_DIR?.trim() || path.join('.data', 'backups')),
      });
      say(`Backup made and proven by a test restore: ${made.folder}`);
      say(`It holds the database and ${made.files} file(s). Copy the folder to another disk or account.`);
      reportMissing(made.missing);
    });
  },

  verify: async () => {
    const checked = await verifyBackup(from(), passphrase());
    say(`This backup restores correctly, with ${checked.files} file(s).`);
    reportMissing(checked.missing);
  },

  restore: async () => {
    const source = { from: from(), passphrase: passphrase() }; // before the database is opened
    await withDatabase(async ({ db }) => {
      const back = await restoreBackup({
        ...source,
        db,
        storage: resolveStorage(process.env, isProduction),
        beforeWriting: checkAuthSecret,
      });
      if (!existingAuthSecret()) saveDevAuthSecret(back.authSecret);
      say(`Restored the database and ${back.files} file(s). Everyone has to sign in again.`);
      reportMissing(back.missing);
    });
  },

  unlisted: () =>
    withDatabase(async ({ db }) => {
      const storage = resolveStorage(process.env, isProduction);
      const files = await findUnlistedFiles(db, storage);
      for (const file of files) say(`${file.key}  stored ${file.storedAt.toISOString().slice(0, 10)}`);
      say(`${files.length} stored file(s) older than a day are in no record.`);
    }),
};

try {
  const command = commands[positionals[0] ?? ''];
  if (!command) throw new Error('Use: npm run backup, backup:verify, backup:restore or files:unlisted.');
  await command();
} catch (err) {
  process.stderr.write(`FAILED  ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
}
