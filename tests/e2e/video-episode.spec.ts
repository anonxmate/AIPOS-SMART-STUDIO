import { expect, test } from '@playwright/test';
import { expectSignedIn, MEMBER, signIn } from './helpers';

/**
 * The first media slice, as a person does it: shots, takes, voice, edit files, cut, approval.
 * Runs after sign-in-and-isolation.spec.ts (file order), which creates the Editor used here.
 */
const video = (name: string) => ({ name, mimeType: 'video/mp4', buffer: Buffer.from(`bytes of ${name}`) });

test('an Editor takes an approved script to an approved export', async ({ page }) => {
  test.setTimeout(120_000);
  // The file before this one ends by using up the sign-in limit.
  await new Promise((r) => setTimeout(r, 10_500));
  await signIn(page, MEMBER.email, MEMBER.password);
  await expectSignedIn(page);
  await page.goto('/video-generation');

  await page.getByLabel('Episode format').selectOption('9:16');
  await page.getByRole('button', { name: /^Prepare \d+ shots?$/ }).click();
  const rows = page.getByRole('button', { name: /No video yet|Approved/ });
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();

  for (let i = 0; i < count; i += 1) {
    await rows.nth(i).click();
    if (i === 0) await expect(page.getByLabel('Format', { exact: true })).toHaveValue('9:16');
    await page.getByLabel('Add video').setInputFiles(video(`flow ${i + 1}.mp4`));
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(page.getByText(`${i + 1} of ${count} approved.`)).toBeVisible();
    await rows.nth(i).click();
  }

  await page.getByLabel('Add voice track').setInputFiles({ name: 'voice.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('voice') });
  await page.getByRole('button', { name: 'Set aside' }).click();
  await expect(page.getByText('voice.mp3 (set aside)')).toBeVisible();
  await page.getByRole('button', { name: 'Use again' }).click();
  await expect(page.getByRole('button', { name: 'Set aside' })).toBeVisible();

  const names: string[] = [];
  page.on('download', (d) => names.push(d.suggestedFilename()));
  await page.getByRole('button', { name: `Download approved takes (${count})` }).click();
  await expect(page.getByText(/^Downloaded \d+ videos?\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Download narration' }).click();
  await page.getByRole('button', { name: 'Download edit list' }).click();
  await page.getByRole('button', { name: 'Download draft captions' }).click();
  await expect.poll(() => names.length).toBe(count + 3);
  expect(names[0]).toMatch(/^001-.+\.mp4$/);
  expect(names.at(-1)).toMatch(/-captions-draft\.srt$/);

  await page.getByLabel('Add cut').setInputFiles(video('episode.mp4'));
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Waiting for a rights review')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download the approved export' })).toBeVisible();
});
