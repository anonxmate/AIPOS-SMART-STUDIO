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
import { REENROLMENT_MAX_FAILURES, REENROLMENT_TTL_HOURS } from '../server/auth/mfaReenrolment.ts';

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
    `Two-step sign-in removed for ${result.name}; ${result.sessionsEnded} session(s) ended.\n\n` +
      `  Re-enrolment code:  ${result.reenrolmentCode}\n\n` +
      'Give this code to them through the channel you used to check their identity (in person, or on\n' +
      'the video call), never by email. They need it, with their password, to link a new authenticator.\n' +
      `It works for ${REENROLMENT_TTL_HOURS} hours and is cancelled after ${REENROLMENT_MAX_FAILURES} wrong tries; it is shown only now.\n` +
      'If it is lost or expires, run this command again.\n'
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
