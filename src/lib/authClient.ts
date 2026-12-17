import { createAuthClient } from 'better-auth/react';

/** Session client for the AIPOS server's Better Auth endpoints (same origin). */
export const authClient = createAuthClient({ basePath: '/api/auth' });

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  mfaEnrolled: boolean;
  /** The role needs two-step sign-in and it is not set up yet. */
  mfaSetupPending: boolean;
  /** The authenticator was reset by an operator: setup needs the one-time re-enrolment code. */
  mfaReenrolmentCodeRequired: boolean;
  canManageMembers: boolean;
}

/** Fired by the API client when the server says the session is gone. */
export const SESSION_EXPIRED_EVENT = 'aipos:session-expired';
/** Fired by the API client when the server requires two-step setup first. */
export const MFA_REQUIRED_EVENT = 'aipos:mfa-required';

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const body = data as { error?: string; message?: string };
    throw new Error(body.error || body.message || `Request failed with status ${res.status}`);
  }
  return data as T;
}

function postJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function fetchSetupStatus(): Promise<{ needsOwner: boolean }> {
  return readJson(await fetch('/api/setup/status'));
}

/** The signed-in user, or null when not signed in. */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  const res = await fetch('/api/me');
  if (res.status === 401) return null;
  return readJson<CurrentUser>(res);
}

export async function createOwnerAccount(input: { name: string; email: string; password: string }): Promise<void> {
  await readJson(await postJson('/api/setup/owner', input));
}

/** Signs in with email and password. `needsCode` means a two-step code must follow. */
export async function signInWithPassword(email: string, password: string): Promise<{ needsCode: boolean }> {
  const { data, error } = await authClient.signIn.email({ email, password });
  if (error) {
    throw new Error(error.status === 401 ? 'Email or password is incorrect.' : error.message || 'Sign-in failed.');
  }
  return { needsCode: Boolean((data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) };
}

/** Answers the sign-in code prompt with an authenticator code or a backup code. */
export async function verifySignInCode(code: string, kind: 'totp' | 'backup'): Promise<void> {
  const url = kind === 'totp' ? '/api/auth/two-factor/verify-totp' : '/api/auth/two-factor/verify-backup-code';
  const res = await postJson(url, { code: code.trim() });
  if (res.status === 429) {
    throw new Error('Too many tries, so this code was not checked. Wait 15 minutes, then try once with a fresh code.');
  }
  if (!res.ok) {
    throw new Error(kind === 'totp' ? 'That code did not work. Check your authenticator and try again.' : 'That backup code did not work.');
  }
}

/** Starts authenticator setup; returns the otpauth URI (for the QR code) and one-time backup codes. */
export async function startMfaSetup(
  password: string,
  reenrolmentCode?: string
): Promise<{ totpURI: string; backupCodes: string[] }> {
  const res = await fetch('/api/auth/two-factor/enable', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(reenrolmentCode ? { 'X-AIPOS-Reenrolment-Code': reenrolmentCode } : {}),
    },
    body: JSON.stringify({ password }),
  });
  if (res.status === 403) {
    // The re-enrolment check explains itself; pass its message on.
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Setup was refused.');
  }
  if (!res.ok) throw new Error('Password is incorrect.');
  return readJson(res);
}

/** Confirms authenticator setup with the first code it shows. */
export async function confirmMfaSetup(code: string): Promise<void> {
  const res = await postJson('/api/auth/two-factor/verify-totp', { code: code.trim() });
  if (!res.ok) throw new Error('That code did not work. Check the time on your phone and try the newest code.');
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
}

export interface InvitationPreview {
  email: string;
  roleLabel: string;
  expiresAt: string;
}

export async function fetchInvitation(token: string): Promise<InvitationPreview> {
  return readJson(await fetch(`/api/invitations/${encodeURIComponent(token)}`));
}

export async function acceptInvitation(token: string, input: { name: string; password: string }): Promise<{ email: string }> {
  return readJson(await postJson(`/api/invitations/${encodeURIComponent(token)}/accept`, input));
}
