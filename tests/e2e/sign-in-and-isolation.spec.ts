import { expect, test, type Page } from '@playwright/test';
import {
  enterSignInCode,
  expectSignedIn,
  freshTotpCode,
  MEMBER,
  MEMBER_PROJECT,
  OTHER_PROJECT,
  OWNER,
  signIn,
  waitForSignInSlot,
} from './helpers';

/**
 * One story, in order, on a fresh in-memory database: the Owner is created and must set up
 * two-step sign-in, signs out and back in, invites an Editor to one project, and the Editor
 * can reach that project but not another one, in the browser or through the API.
 */
test.describe.configure({ mode: 'serial' });

let ownerSecret = '';
let inviteLink = '';

/** A refusal is shown, and it is the real refusal, not the rate limit. */
async function expectRefusal(page: Page) {
  const alert = page.getByRole('alert');
  await expect(alert).toHaveText(/\S/);
  await expect(alert).not.toHaveText(/too many requests/i);
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
}

test('a fresh workspace asks for the Owner account first', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Create the Owner account' })).toBeVisible();
  await expect(page.getByText('Prototype. Video and voice tools are not connected')).toBeVisible();
});

test('a weak Owner password is refused before anything is created', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Full name').fill(OWNER.name);
  await page.getByLabel('Email', { exact: true }).fill(OWNER.email);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create Owner account' }).click();
  await expect(page.getByRole('alert')).toHaveText(/Use at least \d+ characters for the password\./);
  await expect(page.getByRole('heading', { name: 'Create the Owner account' })).toBeVisible();
});

test('the Owner must set up two-step sign-in before using the studio', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Full name').fill(OWNER.name);
  await page.getByLabel('Email', { exact: true }).fill(OWNER.email);
  await page.getByLabel('Password', { exact: true }).fill(OWNER.password);
  await waitForSignInSlot();
  await page.getByRole('button', { name: 'Create Owner account' }).click();

  await expect(page.getByRole('heading', { name: 'Set up two-step sign-in' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(OWNER.password);
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Scan, save, confirm' })).toBeVisible();
  await expect(page.getByAltText('QR code for your authenticator app')).toBeVisible();
  ownerSecret = (await page.getByTestId('mfa-manual-key').innerText()).trim();
  expect(ownerSecret).toMatch(/^[A-Z2-7]{16,}$/);

  // The button stays off until the backup codes are confirmed as saved.
  const turnOn = page.getByRole('button', { name: 'Turn on two-step sign-in' });
  await page.getByLabel('Code', { exact: true }).fill(await freshTotpCode(ownerSecret));
  await expect(turnOn).toBeDisabled();
  await page.getByLabel('I have saved these codes').check();
  await page.getByLabel('Code', { exact: true }).fill(await freshTotpCode(ownerSecret));
  await turnOn.click();

  await expectSignedIn(page);
});

test('a wrong two-step code is refused', async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await expect(page.getByRole('heading', { name: 'Enter your sign-in code' })).toBeVisible();
  const right = await freshTotpCode(ownerSecret);
  const wrong = right === '000000' ? '111111' : '000000';
  await page.getByLabel('Code', { exact: true }).fill(wrong);
  await waitForSignInSlot();
  await page.getByRole('button', { name: 'Verify', exact: true }).click();
  await expectRefusal(page);
  await expect(page.getByRole('heading', { name: 'Enter your sign-in code' })).toBeVisible();
});

test('a wrong password is refused', async ({ page }) => {
  await signIn(page, OWNER.email, 'not-the-right-password');
  await expectRefusal(page);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('the Owner signs out and back in with password and code', async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await enterSignInCode(page, ownerSecret);
  await expectSignedIn(page);

  await signOut(page);
  const workspace = await page.request.get('/api/workspace');
  expect(workspace.status()).toBe(401);
});

test('screen and project addresses open the right page for the Owner', async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await enterSignInCode(page, ownerSecret);
  await expectSignedIn(page);

  await page.goto('/brain-library');
  await expect(page.getByRole('heading', { level: 1, name: 'Knowledge Library & Conflict Centre' })).toBeVisible();

  await page.goto(`/projects/${OTHER_PROJECT.id}`);
  await expect(page.getByRole('heading', { level: 1, name: OTHER_PROJECT.title })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/brain-library$/);

  await page.goto('/some/unknown/page');
  await expect(page).toHaveURL('/');
  await expectSignedIn(page);
});

test('a change made elsewhere shows up after the next change on this page', async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await enterSignInCode(page, ownerSecret);
  await expectSignedIn(page);
  await page.goto(`/projects/${MEMBER_PROJECT.id}`);
  await expect(page.getByRole('button', { name: 'Notifications (3 unread)' })).toBeVisible();

  // Another tab (same account) reads a notification; this page does not know yet.
  const elsewhere = await page.request.post('/api/notifications/ntf-01/read');
  expect(elsewhere.ok()).toBe(true);
  await expect(page.getByRole('button', { name: 'Notifications (3 unread)' })).toBeVisible();

  // A change here was built on a newer version than this page holds, so the page reloads
  // its view instead of merging, and picks up the other tab's change too.
  await page.getByRole('button', { name: 'Pause Project' }).click();
  await expect(page.getByRole('button', { name: 'Resume Project' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Notifications (2 unread)' })).toBeVisible();

  await page.getByRole('button', { name: 'Resume Project' }).click();
  await expect(page.getByRole('button', { name: 'Pause Project' })).toBeVisible();
});

test('the Owner invites an Editor to one project', async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);
  await enterSignInCode(page, ownerSecret);
  await expectSignedIn(page);

  const res = await page.request.post('/api/admin/invitations', {
    data: { email: MEMBER.email, role: 'editor', projectIds: [MEMBER_PROJECT.id] },
  });
  expect(res.status()).toBe(201);
  inviteLink = ((await res.json()) as { link: string }).link;
  expect(inviteLink).toContain('/invite/');
});

test('the Editor accepts the invitation and sees only their project', async ({ page }) => {
  await page.goto(new URL(inviteLink).pathname);
  await expect(page.getByRole('heading', { name: 'Join AIPOS Studios' })).toBeVisible();
  await expect(page.getByText(MEMBER.email)).toBeVisible();
  await page.getByLabel('Full name').fill(MEMBER.name);
  await page.getByLabel('Password', { exact: true }).fill(MEMBER.password);
  await page.getByLabel('Confirm password').fill(MEMBER.password);
  await waitForSignInSlot();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expectSignedIn(page);

  const workspace = await page.request.get('/api/workspace');
  expect(workspace.status()).toBe(200);
  const body = (await workspace.json()) as { projects: { id: string }[] };
  expect(body.projects.map((p) => p.id)).toEqual([MEMBER_PROJECT.id]);
  // No record of any other project leaks anywhere in the workspace payload.
  const raw = JSON.stringify(body);
  expect(raw).not.toContain(OTHER_PROJECT.id);
  expect(raw).not.toContain(OTHER_PROJECT.title);

  // The project page loads its own records from the project endpoint, not the whole workspace.
  const projectRecords = page.waitForResponse(
    (res) => new URL(res.url()).pathname === `/api/projects/${MEMBER_PROJECT.id}` && res.request().method() === 'GET'
  );
  await page.goto(`/projects/${MEMBER_PROJECT.id}`);
  const recordsResponse = await projectRecords;
  expect(recordsResponse.status()).toBe(200);
  expect(await recordsResponse.text()).not.toContain(OTHER_PROJECT.id);
  await expect(page.getByRole('heading', { level: 1, name: MEMBER_PROJECT.title })).toBeVisible();
});

test('the Editor uploads a file to their project and downloads it again', async ({ page }) => {
  await signIn(page, MEMBER.email, MEMBER.password);
  await expectSignedIn(page);
  await page.goto(`/projects/${MEMBER_PROJECT.id}`);
  await page.getByRole('tab', { name: 'Assets' }).click();

  await page.getByLabel('Upload file').setInputFiles({ name: 'scene notes.txt', mimeType: 'text/plain', buffer: Buffer.from('take two') });
  const link = page.getByRole('link', { name: 'Download scene notes.txt v1' });
  await expect(link).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('scene notes.txt');
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  expect(Buffer.concat(chunks).toString()).toBe('take two');
});

test('the Editor cannot open another project in the browser or the API', async ({ page }) => {
  await signIn(page, MEMBER.email, MEMBER.password);
  await expectSignedIn(page);

  await page.goto(`/projects/${OTHER_PROJECT.id}`);
  await expect(page.getByRole('heading', { name: 'Project not available' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(OTHER_PROJECT.title);

  const read = await page.request.get(`/api/projects/${OTHER_PROJECT.id}`);
  expect(read.status()).toBe(404);

  const invite = await page.request.post('/api/admin/invitations', {
    data: { email: 'someone@aipos.test', role: 'editor', projectIds: [] },
  });
  expect(invite.status()).toBe(403);
});

test('the invitation link cannot be used twice', async ({ page }) => {
  await page.goto(new URL(inviteLink).pathname);
  await expect(page.getByRole('heading', { name: 'Invitation not available' })).toBeVisible();
});

test('rapid repeated sign-in attempts are slowed down', async ({ page }) => {
  // Start from an empty window so the count below is exact.
  await new Promise((r) => setTimeout(r, 10_500));
  const statuses: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const res = await page.request.post('/api/auth/sign-in/email', {
      data: { email: OWNER.email, password: 'not-the-right-password' },
    });
    statuses.push(res.status());
  }
  expect(statuses.slice(0, 3).every((s) => s === 401)).toBe(true);
  expect(statuses[3]).toBe(429);
});
