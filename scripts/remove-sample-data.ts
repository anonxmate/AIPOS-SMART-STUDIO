/**
 * Removes the sample projects and records from the workspace. Stop the app and back up first.
 * Usage: npm run data:remove-samples            (counts only)
 *        npm run data:remove-samples -- --yes   (removes)
 */
import { DEFAULT_WORKSPACE_ID } from '../server/access/directory.ts';
import { openDatabase, resolveDatabaseLocation } from '../server/db/client.ts';
import { removeSampleData } from '../server/persistence/removeSampleData.ts';

const apply = process.argv.includes('--yes');
const handle = await openDatabase(resolveDatabaseLocation());
try {
  const { removed, kept } = await removeSampleData(handle.db, DEFAULT_WORKSPACE_ID, apply);
  const verb = apply ? 'Removed' : 'Would remove';
  process.stdout.write(`${verb} ${removed} sample records. ${kept} records kept.\n`);
  if (!apply && removed > 0) process.stdout.write('Run again with --yes to remove them.\n');
} finally {
  await handle.close();
}
