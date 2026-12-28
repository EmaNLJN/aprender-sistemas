import { expect, test } from '../fixtures';
import { STUDENT } from '../lib/api-contract';
import { copySaved, readStoredCopy, watchCopySaved } from '../lib/content-copy';
import { urls } from '../lib/urls';

const CHOICE = `taller-v2-compartida:${STUDENT.id}`;

// Turning the mode on forgets the copy after it remembers the choice: a reload in between leaves it.
test('a start of a shared computer forgets the content copy that an earlier one left', async ({
  shell,
  account,
  context,
  page,
}) => {
  await watchCopySaved(context);
  await shell.goto(urls.view('proyecto'));
  expect(await copySaved(page)).toBe(true);
  expect(await readStoredCopy(page)).not.toBeNull();
  await page.evaluate((key) => localStorage.setItem(key, '1'), CHOICE);

  await page.reload();

  expect(await copySaved(page)).toBe(false);
  expect(await readStoredCopy(page)).toBeNull();
  await account.open();
  await expect(account.sharedComputer()).toBeChecked();
});
