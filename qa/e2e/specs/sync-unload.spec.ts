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

// Says no to the browser: the page stays.
function dialogsRefused(page: Page): string[] {
  const seen: string[] = [];
  page.on('dialog', (dialog) => {
    seen.push(dialog.type());
    void dialog.dismiss();
  });
  return seen;
}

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

  // Without a connection the page of the link would not come.
  test('following a link of the workshop asks', async ({ shell, page }) => {
    const dialogs = dialogsRefused(page);
    await shell.menuLink('laboratorio').click();
    await expect.poll(() => dialogs).toEqual(['beforeunload']);
    await expect(shell.heading('proyecto')).toBeVisible();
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

test.describe('with changes that the server does not take, on a shared computer', () => {
  test.beforeEach(async ({ shell, project, api, storage, pageIssues }) => {
    pageIssues.expectIssue(/status of 503/, 'the server takes no changes');
    await storage.seedRaw({ [SHARED_MODE]: '1' });
    api.on(SYNC, () => ({ status: 503, json: errorBody('server_error') }));
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONE).click();
    await expect(shell.toast).toContainText('No pudimos sincronizar', SENT);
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

  test('a link whose page never came leaves the question for closing', async ({ shell, page }) => {
    await page.route(
      (url) => url.pathname === '/',
      () => new Promise(() => undefined),
    );
    const dialogs = dialogsSeen(page);
    const stopped = page.waitForEvent('requestfailed', (request) => request.isNavigationRequest());
    await page.evaluate(() => void setTimeout(() => window.stop(), 1_000));
    await shell.menuLink('laboratorio').dispatchEvent('click');
    await stopped;
    expect(dialogs).toEqual([]);

    await closeAsTheStudentWould(page);
    expect(dialogs).toEqual(['beforeunload']);
  });
});

test('without the storage of the tab, following a link of the workshop asks', async ({
  shell,
  project,
  api,
  storage,
  context,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 503/, 'the server takes no changes');
  await storage.block();
  await context.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage is blocked', 'SecurityError');
      },
    });
  });
  api.on(SYNC, () => ({ status: 503, json: errorBody('server_error') }));
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await expect(shell.toast).toContainText('No pudimos sincronizar', SENT);

  const dialogs = dialogsRefused(page);
  await shell.menuLink('laboratorio').click();
  await expect.poll(() => dialogs).toEqual(['beforeunload']);
});

// The next document would be of the other account: what waits in the tab would be left there. The
// dialog leaves the menu inert, so what takes the student away is the browser's own reload.
test('with another account in the session, reloading without «Recargar» asks', async ({
  shell,
  project,
  storage,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the session belongs to another account now');
  await storage.seedRaw({ [SHARED_MODE]: '1' });
  api.on(SYNC, () => ({ status: 409, json: errorBody('account_mismatch') }));
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await expect(shell.mismatchDialog).toBeVisible(SENT);

  const dialogs = dialogsRefused(page);
  // Refused, the reload never ends.
  void page.reload().catch(() => undefined);

  await expect.poll(() => dialogs).toEqual(['beforeunload']);
  await expect(shell.mismatchDialog).toBeVisible();
});
