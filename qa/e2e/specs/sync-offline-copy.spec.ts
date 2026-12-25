import type { BrowserContext, Route } from '@playwright/test';
import { expect, test } from '../fixtures';
import { errorBody } from '../lib/api-contract';
import { copySaved, watchCopySaved } from '../lib/content-copy';
import { frozenProgress } from '../lib/curriculum';
import { urls } from '../lib/urls';

const MILESTONES = ['Un lugar para guardar cosas', 'Tu programa entiende comandos'] as const;

async function cutTheApi(context: BrowserContext): Promise<() => Promise<void>> {
  const refuse = (route: Route) => route.abort();
  await context.route('**/api/**', refuse);
  return () => context.unroute('**/api/**', refuse);
}

test('opened without the server on the saved copy, it says where the account stands and what comes later', async ({
  shell,
  project,
  account,
  api,
  context,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the API cannot be reached');
  pageIssues.expectIssue(/status of 409/, 'another account signed in meanwhile');
  await watchCopySaved(context);
  await shell.goto(urls.view('proyecto'));
  expect(await copySaved(page)).toBe(true);
  // The routes of the page come before those of the context: the double steps aside for the cut.
  await page.unroute('**/api/**');
  const restore = await cutTheApi(context);
  await page.reload();
  await expect(project.milestone(MILESTONES[0])).toBeVisible();

  await expect(shell.accountStatus).toHaveText('Sin conexión con el taller');
  await expect(account.entry).toHaveCount(0);

  await project.milestone(MILESTONES[1]).click();
  api.on('POST /api/sync', () => ({ status: 409, json: errorBody('account_mismatch') }));
  api.on('GET /api/progress', () => ({ status: 409, json: errorBody('account_mismatch') }));
  await restore();
  await api.serve(page);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));

  await expect(shell.mismatchDialog).toBeVisible({ timeout: 15_000 });
});

// Without the server the answer could not be kept, and it holds for the whole visit.
test('opened without the server, «¿Este progreso es tuyo?» waits for the next page with it', async ({
  shell,
  project,
  progressQuestion,
  storage,
  api,
  context,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the API cannot be reached');
  await watchCopySaved(context);
  await shell.goto(urls.view('proyecto'));
  expect(await copySaved(page)).toBe(true);
  await storage.seedRaw(frozenProgress);
  await page.unroute('**/api/**');
  const restore = await cutTheApi(context);
  await page.reload();
  await expect(project.milestone(MILESTONES[0])).toBeVisible();

  await expect(shell.accountStatus).toHaveText('Sin conexión con el taller');
  await expect(progressQuestion.dialog).toHaveCount(0);

  await restore();
  await api.serve(page);
  await page.reload();
  await expect(progressQuestion.dialog).toBeVisible();
});
