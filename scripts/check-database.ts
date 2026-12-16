/**
 * Applies migrations to DATABASE_URL (or a temporary PGlite database) and checks
 * that the audit log refuses changes. Usage: npm run db:check
 */
import { sql } from 'drizzle-orm';
import { openDatabase } from '../server/db/client.ts';
import { auditEvent } from '../server/db/schema.ts';

const location = process.env.DATABASE_URL || 'memory://';
const handle = await openDatabase(location);
try {
  await handle.db.insert(auditEvent).values({
    workspaceId: 'db-check',
    actorLabel: 'db:check',
    role: 'system',
    action: 'DB_CHECK',
    scope: 'global://db-check',
    outcome: 'allowed',
    detail: 'Migration check row.',
    correlationId: `corr-db-check-${Date.now()}`,
  });
  const blocked = await handle.db
    .execute(sql`update audit_event set detail = 'tampered' where workspace_id = 'db-check'`)
    .then(() => false)
    .catch((err: Error) => /append-only/.test(String(err.cause ?? err)));
  if (!blocked) {
    throw new Error('audit_event accepted an UPDATE; the append-only trigger is missing.');
  }
  process.stdout.write(`database check passed (${handle.kind})\n`);
} finally {
  await handle.close();
}
