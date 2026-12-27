import { expect, test } from '../fixtures';
import { readStoredCopy, replaceStoredCopy } from '../lib/content-copy';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { urls } from '../lib/urls';

// A tab left open on the version before does not know the new exercises, and drops their records from
// the browser when it saves.
test('the first start of a version with another format of the copy reloads the tabs left open', async ({
  page,
  shell,
  otherTab,
}) => {
  await page.goto(urls.view('proyecto'));
  await expect(shell.heading('proyecto')).toBeVisible();
  await expect.poll(() => readStoredCopy(page)).not.toBeNull();
  await replaceStoredCopy(page, { ...((await readStoredCopy(page)) as object), format: 1 });
  await markDocument(page);

  await otherTab.page.goto(urls.view('atlas'));

  await expect.poll(() => documentWasReloaded(page)).toBe(true);
  await expect(shell.heading('proyecto')).toBeVisible();
});

test('a start over a copy of this version leaves the other tabs alone', async ({
  page,
  shell,
  otherTab,
}) => {
  await page.goto(urls.view('proyecto'));
  await expect(shell.heading('proyecto')).toBeVisible();
  await expect.poll(() => readStoredCopy(page)).not.toBeNull();
  await markDocument(page);

  await otherTab.page.goto(urls.view('atlas'));
  await expect(otherTab.page.getByRole('heading', { level: 1 })).toBeVisible();

  expect(await documentWasReloaded(page)).toBe(false);
});
