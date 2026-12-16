import { expect, type Page } from '@playwright/test';
import { base32 } from '@better-auth/utils/base32';
import { createOTP } from '@better-auth/utils/otp';

/** Test-only accounts. They exist only in the in-memory database of a test run. */
export const OWNER = { name: 'E2E Owner', email: 'e2e-owner@aipos.test', password: 'e2e-owner-password-1' };
export const MEMBER = { name: 'E2E Editor', email: 'e2e-editor@aipos.test', password: 'e2e-editor-password-1' };

/** The project the member is invited to, and one they must never see (both from the seed data). */
export const MEMBER_PROJECT = { id: 'proj-movie-01', title: 'Lagos Midnight Express' };
export const OTHER_PROJECT = { id: 'proj-doc-01', title: 'Sahel Solar Corridors' };

const TOTP_STEP_MS = 30_000;

/**
 * The server allows 3 sign-in requests from one address, and the count starts again only
 * after 10 quiet seconds since the last one (Better Auth's default rule for /sign-in).
 * The tests keep under it instead of turning the protection off.
 */
const SIGN_IN_LIMIT = 3;
const SIGN_IN_QUIET_MS = 10_000;
let signInCount = 0;
let lastSignInAt = 0;

/** Call right before anything that sends a sign-in request (form, code, invitation). */
export async function waitForSignInSlot(): Promise<void> {
  if (Date.now() - lastSignInAt > SIGN_IN_QUIET_MS) signInCount = 0;
  if (signInCount >= SIGN_IN_LIMIT) {
    await new Promise((r) => setTimeout(r, lastSignInAt + SIGN_IN_QUIET_MS + 500 - Date.now()));
    signInCount = 0;
  }
  signInCount += 1;
  lastSignInAt = Date.now();
}

export function totpCode(secret: string): Promise<string> {
  return createOTP(base32.decode(secret)).totp();
}

/**
 * A code from the next 30-second window when the current one is about to end, so a code
 * is never typed just as it expires.
 */
export async function freshTotpCode(secret: string): Promise<string> {
  const left = TOTP_STEP_MS - (Date.now() % TOTP_STEP_MS);
  if (left < 5_000) await new Promise((r) => setTimeout(r, left + 250));
  return totpCode(secret);
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await waitForSignInSlot();
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function enterSignInCode(page: Page, secret: string) {
  await expect(page.getByRole('heading', { name: 'Enter your sign-in code' })).toBeVisible();
  await waitForSignInSlot();
  await page.getByLabel('Code', { exact: true }).fill(await freshTotpCode(secret));
  await page.getByRole('button', { name: 'Verify', exact: true }).click();
}

export async function expectSignedIn(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Global Command Centre' })).toBeVisible();
}
