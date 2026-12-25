import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { ApiDouble, ApiReply } from '../fixtures/api-double';
import type { StorageControl } from '../fixtures/storage-control';
import { EMPTY_AREAS, STUDENT, errorBody, type PublishedAccount } from '../lib/api-contract';
import { urls } from '../lib/urls';
import type { ProjectPage } from '../pages/project';
import type { ShellPage } from '../pages/shell';

const MILESTONES = ['Un lugar para guardar cosas', 'Tu programa entiende comandos'] as const;
const SHARED_MODE = `taller-v2-compartida:${STUDENT.id}`;
const SPACE = `taller-v2:${STUDENT.id}:`;
const START = new Date('2026-10-28T12:00:00.000Z');
const SYNC = 'POST /api/sync';
const PHOTO = 'GET /api/progress';
const LOGOUT = 'POST /api/auth/logout';
const OFFLINE: ApiReply = { status: 0, abort: true };
const DOWNLOAD = 'Descargar lo que no se envió';
const KEPT = 'vence en 30 días';
const BETO: PublishedAccount = { ...STUDENT, id: 52, name: 'Beto Sosa', email: 'beto@x.com' };
const MODIFYING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

interface Screens {
  readonly shell: ShellPage;
  readonly project: ProjectPage;
}

const changesSent = (api: ApiDouble): number =>
  api.calls.filter((call) => MODIFYING.has(call.method)).length;

async function tabKeys(page: Page): Promise<string[]> {
  const keys = await page.evaluate(() => Object.keys(sessionStorage));
  return keys.filter((key) => key.startsWith(SPACE));
}

async function accountKeys(storage: StorageControl): Promise<string[]> {
  return Object.keys(await storage.rawSnapshot()).filter((key) => key.startsWith(SPACE));
}

// Another account signed in to this browser: the next request of this tab finds out.
async function changeAccount(api: ApiDouble, page: Page, { shell, project }: Screens) {
  api.account = BETO;
  await project.milestone(MILESTONES[1]).click();
  await page.clock.runFor(2_500);
  await expect(shell.mismatchDialog).toBeVisible();
}

async function expectNoNames(shell: ShellPage): Promise<void> {
  for (const secret of [STUDENT.email, STUDENT.name, BETO.email, BETO.name]) {
    await expect(shell.mismatchDialog).not.toContainText(secret);
  }
  await expect(shell.mismatchDialog).not.toContainText(/\b(?:41|52)\b/);
}

const CAUSES: ReadonlyArray<{
  cause: string;
  issue?: RegExp;
  arrange(api: ApiDouble): void;
}> = [
  {
    cause: 'a 409 account_mismatch',
    issue: /status of 409/,
    arrange(api) {
      api.account = BETO;
    },
  },
  {
    cause: 'an expired token that turns out to be of another account',
    issue: /status of 419/,
    arrange(api) {
      api.reply(SYNC, { status: 419, json: errorBody('csrf_token_mismatch') });
      api.account = BETO;
    },
  },
];

for (const { cause, issue, arrange } of CAUSES) {
  test(`opens the dialog after ${cause}`, async ({ shell, project, api, page, pageIssues }) => {
    if (issue) pageIssues.expectIssue(issue, 'the session is of another account');
    await page.clock.install({ time: START });
    await shell.goto(urls.view('proyecto'));
    arrange(api);
    await project.milestone(MILESTONES[0]).click();
    await page.clock.runFor(2_500);

    await expect(shell.mismatchDialog).toBeVisible();
    await expect(shell.mismatchDialog).toContainText(KEPT);
    await expectNoNames(shell);
  });
}

test('opens the dialog over a photo of the progress of another account', async ({ shell, api }) => {
  api.on(PHOTO, () => ({
    status: 200,
    json: {
      userId: BETO.id,
      epoch: 1,
      revision: 0,
      resetAt: null,
      contentVersion: api.contentVersion,
      serverTime: START.toISOString(),
      full: true,
      ...EMPTY_AREAS,
    },
  }));
  await shell.goto(urls.view('proyecto'));

  await expect(shell.mismatchDialog).toBeVisible();
});

test('takes no key meant for what the student was writing', async ({
  shell,
  method,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the session is of another account');
  await page.clock.install({ time: START });
  await shell.goto(urls.view('metodo'));
  api.account = BETO;
  await method.learnedNote.click();
  await page.keyboard.type('hoy entendí');
  await page.clock.runFor(2_500);
  await expect(shell.mismatchDialog).toBeVisible();

  await page.keyboard.type(' que el préstamo no copia\n');

  await expect(shell.mismatchDialog.getByRole('heading')).toBeFocused();
  await expect(shell.mismatchDialog).toBeVisible();
});

test('leaves the page inert until it is reloaded, and sends nothing more', async ({
  shell,
  project,
  api,
  storage,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the session is of another account');
  await storage.watchWrites();
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await changeAccount(api, page, { shell, project });
  const stored = await storage.rawSnapshot();
  const writes = await storage.rawWrites();
  const sent = changesSent(api);

  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(shell.mismatchDialog).toBeVisible();
  await page.keyboard.press('Tab');
  await page.mouse.click(2, 2);
  await page.keyboard.type('un cambio que no debe escribirse');
  await page.clock.runFor(120_000);

  await expect(shell.mismatchDialog).toBeVisible();
  expect(await shell.mismatchDialog.evaluate((node) => node.contains(document.activeElement))).toBe(
    true,
  );
  expect(await storage.rawSnapshot()).toEqual(stored);
  expect(await storage.rawWrites()).toEqual(writes);
  expect(changesSent(api)).toBe(sent);
});

test('in the browser only reloads, and what was not sent waits for its account', async ({
  shell,
  project,
  api,
  storage,
  page,
  access,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the session is of another account');
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await changeAccount(api, page, { shell, project });
  await expect(shell.mismatchButton(DOWNLOAD)).toHaveCount(0);
  await expect(shell.mismatchDialog.getByRole('heading')).toBeFocused();
  const kept = await accountKeys(storage);
  api.account = null;

  await shell.mismatchButton('Recargar').click();

  await expect(access.heading('Ingresá al taller')).toBeVisible();
  expect(kept).toContain(`${SPACE}cola`);
  expect(await accountKeys(storage)).toEqual(kept);
});

for (const blocked of [false, true]) {
  const where = blocked ? 'with the storage blocked' : 'on a shared computer';
  test(`${where}, offers the copy and reloading leaves nothing of the account`, async ({
    shell,
    project,
    api,
    storage,
    page,
    access,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the first change cannot be sent');
    pageIssues.expectIssue(/status of 409/, 'the session is of another account');
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    if (blocked) await storage.block();
    else await storage.seedRaw({ [SHARED_MODE]: '1' });
    await page.clock.install({ time: START });
    api.reply(SYNC, OFFLINE);
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONES[0]).click();
    await page.clock.runFor(2_500);
    await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
    await changeAccount(api, page, { shell, project });
    await expect(shell.mismatchDialog).toContainText('2 cambios que no llegaron a enviarse');
    await expect(shell.mismatchDialog.getByRole('heading')).toBeFocused();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      shell.mismatchButton(DOWNLOAD).click(),
    ]);
    const file = JSON.parse(await readFile((await download.path())!, 'utf8')) as {
      operations: unknown[];
    };
    expect(file).toMatchObject({ format: 'taller-cambios-sin-enviar', version: 1 });
    expect(file.operations).toHaveLength(2);
    await expect(shell.mismatchDialog).toBeVisible();
    expect(await tabKeys(page)).not.toEqual([]);
    api.account = null;

    await shell.mismatchButton('Recargar').click();

    await expect(access.heading('Ingresá al taller')).toBeVisible();
    expect(await tabKeys(page)).toEqual([]);
    expect(dialogs).toEqual([]);
  });
}

test('takes over from the question of «Salir», which decides nothing', async ({
  shell,
  project,
  account,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the change cannot be sent');
  pageIssues.expectIssue(/status of 409/, 'the session is of another account');
  await page.clock.install({ time: START });
  api.on(SYNC, () => OFFLINE);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONES[0]).click();
  await account.open();
  await account.signOut();
  await expect(account.question).toBeVisible();

  api.on(SYNC, () => ({ status: 409, json: errorBody('account_mismatch') }));
  await page.clock.runFor(120_000);

  await expect(shell.mismatchDialog).toBeVisible();
  await expect(account.question).toHaveCount(0);
  await expect(shell.mismatchDialog.getByRole('heading')).toBeFocused();
  expect(api.callsTo(LOGOUT)).toHaveLength(0);
});
