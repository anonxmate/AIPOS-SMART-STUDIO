import { createAuthClient } from 'better-auth/react';

/** Session client for the AIPOS server's Better Auth endpoints (same origin). */
export const authClient = createAuthClient({ basePath: '/api/auth' });

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
}

/** Fired by the API client when the server says the session is gone. */
export const SESSION_EXPIRED_EVENT = 'aipos:session-expired';

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed with status ${res.status}`);
  }
  return data as T;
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
  await readJson(
    await fetch('/api/setup/owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  );
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await authClient.signIn.email({ email, password });
  if (error) {
    throw new Error(error.status === 401 ? 'Email or password is incorrect.' : error.message || 'Sign-in failed.');
  }
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
}
