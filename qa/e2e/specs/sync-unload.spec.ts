import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { ApiReply } from '../fixtures/api-double';
import { STUDENT, errorBody } from '../lib/api-contract';
import { urls } from '../lib/urls';

const MILESTONE = 'Un lugar para guardar cosas';
const SHARED_MODE = `taller-v2-compartida:${STUDENT.id}`;
const SYNC = 'POST /api/sync';
const PASSWORD = 'una contraseña larga';
const DOWN: ApiReply[] = Array.from({ length: 50 }, () => ({ status: 0, abort: true }));
// The send waits two seconds after the last keystroke.
const SENT = { timeout: 10_000 };

function dialogsSeen(page: Page): string[] {
  const seen: string[] = [];
  page.on('dialog', (dialog) => {
    seen.push(dialog.type());
    void dialog.accept();
  });
  return seen;
}

async function closeAsTheStudentWould(page: Page): Promise<void> {
  const closed = page.waitForEvent('close');
  await page.close({ runBeforeUnload: true });
  await closed;
}

for (const [where, lose] of [
  ['a shared computer', 'shared'],
  ['a browser that blocks storage', 'blocked'],
] as const) {
  test(`closing on ${where} with changes not sent asks first`, async ({
    shell,
    project,
    api,
    storage,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the changes cannot be sent');
    if (lose === 'shared') await storage.seedRaw({ [SHARED_MODE]: '1' });
    else await storage.block();
    api.reply(SYNC, ...DOWN);
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONE).click();
    await expect(shell.toast).toContainText('Sin conexión', SENT);

    const asked = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dialog = await asked;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
    expect(page.isClosed()).toBe(false);
  });
}

test.describe('with changes not sent on a shared computer', () => {
  test.beforeEach(async ({ shell, project, api, storage, pageIssues }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the changes cannot be sent');
    await storage.seedRaw({ [SHARED_MODE]: '1' });
    api.reply(SYNC, ...DOWN);
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONE).click();
    await expect(shell.toast).toContainText('Sin conexión', SENT);
  });

  test('following a link of the workshop to another document does not ask', async ({
    shell,
    page,
  }) => {
    const dialogs = dialogsSeen(page);
    await Promise.all([page.waitForEvent('load'), shell.openFromMenu('laboratorio')]);
    await expect(shell.heading('laboratorio')).toBeVisible();
    expect(dialogs).toEqual([]);
  });

  test('«Recargar», which the student chose, does not ask', async ({
    account,
    api,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'the session belongs to another account now');
    api.reply('POST /api/auth/confirm-password', {
      status: 409,
      json: errorBody('account_mismatch'),
    });
    const dialogs = dialogsSeen(page);
    await account.open();
    await account.openAction('Descargar mis datos');
    await account.confirmWithPassword('Descargar mis datos', PASSWORD);
    const reload = account
      .actionDialog('Descargar mis datos')
      .getByRole('button', { name: 'Recargar', exact: true });
    await Promise.all([page.waitForEvent('load'), reload.click()]);
    expect(dialogs).toEqual([]);
  });

  test('reloading from the browser asks', async ({ page }) => {
    const dialogs = dialogsSeen(page);
    await page.reload();
    expect(dialogs).toEqual(['beforeunload']);
  });
});

test('closing once the changes arrived does not ask', async ({
  shell,
  project,
  api,
  storage,
  page,
}) => {
  await storage.seedRaw({ [SHARED_MODE]: '1' });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await expect.poll(() => api.callsTo(SYNC).length, SENT).toBe(1);
  await expect
    .poll(
      () => api.progressOf(STUDENT.id).row('route.marks', 'milestone', 'rust-memory')?.marked,
      SENT,
    )
    .toBe(true);
  const dialogs = dialogsSeen(page);
  await closeAsTheStudentWould(page);
  expect(dialogs).toEqual([]);
});

test('closing with changes not sent in a browser that keeps them does not ask', async ({
  shell,
  project,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the changes cannot be sent');
  api.reply(SYNC, ...DOWN);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await expect(shell.toast).toContainText('Sin conexión', SENT);
  const dialogs = dialogsSeen(page);
  await closeAsTheStudentWould(page);
  expect(dialogs).toEqual([]);
});
