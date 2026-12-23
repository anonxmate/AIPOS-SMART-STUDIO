import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectSignedIn, MEMBER, signIn } from './helpers';

/**
 * The first media slice, as a person does it: shots, takes, voice, edit files, cut, approval.
 * Runs after sign-in-and-isolation.spec.ts (file order), which creates the Editor used here.
 */
const video = (name: string) => ({ name, mimeType: 'video/mp4', buffer: Buffer.from(`bytes of ${name}`) });

test('an Editor takes their own script to an approved export', async ({ page }) => {
  test.setTimeout(120_000);
  // The file before this one ends by using up the sign-in limit.
  await new Promise((r) => setTimeout(r, 10_500));
  await signIn(page, MEMBER.email, MEMBER.password);
  await expectSignedIn(page);

  await page.goto('/production-script-engine');
  await page.getByLabel('Script text').fill(readFileSync('docs/episodes/krakatoa-1883.txt', 'utf8'));
  await page.getByRole('button', { name: 'Add this script' }).click();
  await expect(page.getByText('Script added. Read it, then approve it.')).toBeVisible();
  await expect(page.getByLabel('Script text')).toHaveValue('');
  await page.getByRole('button', { name: /Viral/ }).last().click();
  await page.getByRole('button', { name: /Approve As-Is/ }).click();
  await expect(page.getByText(/approved/i).first()).toBeVisible();

  await page.goto('/video-generation');
  await page.getByLabel('Script', { exact: true }).selectOption({ label: 'The Explosion Heard 3,000 Miles Away (approved)' });

  await page.getByLabel('Episode format').selectOption('9:16');
  await page.getByRole('button', { name: /^Prepare \d+ shots?$/ }).click();
  const rows = page.getByRole('button', { name: /No video yet|Approved/ });
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBe(10);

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

  const save = async (button: string) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
    const chunks: Buffer[] = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
    return { name: download.suggestedFilename(), content: Buffer.concat(chunks).toString() };
  };
  const zip = await save(`Download approved takes (${count})`);
  expect(zip.name).toBe('The-Explosion-Heard-3-000-Miles-Away-takes.zip');
  expect(zip.content).toContain('001-Guns-in-the-night.mp4');
  expect(zip.content).toContain('bytes of flow 10.mp4');
  expect((await save('Download narration')).content).toMatch(/^A police chief hears/);
  expect((await save('Download edit list')).content).toContain('Video: 010-Still-active.mp4');
  expect((await save('Download draft captions')).name).toMatch(/-captions-draft\.srt$/);

  await page.getByLabel('Add cut').setInputFiles(video('episode.mp4'));
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Waiting for a rights review')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download the approved export' })).toBeVisible();
});
