/**
 * Removes a lost authenticator so the account can set up a new one at its next sign-in.
 * Run on the server with the app stopped (a local PGlite database allows one process at a time):
 *
 *   npm run auth:reset-mfa -- --email owner@example.com --reason "Phone lost, identity checked in person"
 *
 * See docs/operations/mfa-recovery.md before using it.
 */
import os from 'node:os';
import { parseArgs } from 'node:util';
import { openDatabase, resolveDatabaseLocation } from '../server/db/client.ts';
import { MfaResetError, resetTwoFactor } from '../server/auth/mfaRecovery.ts';

const { values } = parseArgs({
  options: { email: { type: 'string' }, reason: { type: 'string' } },
});
if (!values.email || !values.reason) {
  process.stderr.write('Usage: npm run auth:reset-mfa -- --email <address> --reason "<why, and how identity was checked>"\n');
  process.exit(2);
}

const handle = await openDatabase(resolveDatabaseLocation());
try {
  const result = await resetTwoFactor(handle.db, {
    email: values.email,
    reason: values.reason,
    operator: os.userInfo().username,
  });
  process.stdout.write(
    `Two-step sign-in removed for ${result.name}; ${result.sessionsEnded} session(s) ended. ` +
      'They must set up a new authenticator at their next sign-in.\n\n' +
      'IMPORTANT: until they do, the account is protected by its password only. Have them sign in and\n' +
      'scan the new QR code now, and change the password too if it may also be known to someone else.\n'
  );
} catch (err) {
  if (err instanceof MfaResetError) {
    process.stderr.write(`${err.message}\n`);
    process.exitCode = 1;
  } else {
    process.stderr.write(`Reset failed; nothing was changed. ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
} finally {
  await handle.close();
}
