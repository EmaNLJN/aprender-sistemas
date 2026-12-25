import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { SentBatch } from '../fixtures/account-progress';
import type { ApiCall, ApiDouble, ApiReply } from '../fixtures/api-double';
import { STUDENT, errorBody } from '../lib/api-contract';
import { urls } from '../lib/urls';

const MILESTONES = ['Un lugar para guardar cosas', 'Tu programa entiende comandos'] as const;
const SHARED_MODE = `taller-v2-compartida:${STUDENT.id}`;
const START = new Date('2026-10-28T12:00:00.000Z');
const SYNC = 'POST /api/sync';
const PHOTO = 'GET /api/progress';
const BACK = 'Listo: tus cambios llegaron a tu cuenta.';
const DOWN: ApiReply[] = Array.from({ length: 50 }, () => ({ status: 0, abort: true }));

interface ToastWindow {
  __e2eToasts?: string[];
}

// The toast keeps one text at a time: what it said, and how often, is only seen while it says it.
async function recordToasts(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as ToastWindow).__e2eToasts = said;
    document.addEventListener('DOMContentLoaded', () => {
      const toast = document.getElementById('toast')!;
      new MutationObserver(() => said.push(toast.textContent)).observe(toast, { childList: true });
    });
  });
  return () => page.evaluate(() => (window as ToastWindow).__e2eToasts ?? []);
}

async function comeBackOnline(page: Page): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.clock.runFor(5_000);
}

const EPISODES = [
  {
    where: 'the browser',
    shared: false,
    offline:
      'Sin conexión con el taller. Tus cambios quedan en este navegador y se envían cuando vuelva.',
  },
  {
    where: 'the memory of a shared computer',
    shared: true,
    offline:
      'Sin conexión con el taller. Tus cambios viven sólo en esta pestaña: no la cierres hasta que se envíen.',
  },
];

for (const { where, shared, offline } of EPISODES) {
  test(`losing the connection with changes in ${where} is said once, and so is their arrival`, async ({
    shell,
    project,
    api,
    storage,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the connection is down');
    if (shared) await storage.seedRaw({ [SHARED_MODE]: '1' });
    const toasts = await recordToasts(page);
    await page.clock.install({ time: START });
    api.reply(SYNC, ...DOWN);
    await shell.goto(urls.view('proyecto'));

    await project.milestone(MILESTONES[0]).click();
    await page.clock.runFor(2_500);
    await expect(shell.toast).toHaveText(offline);
    await project.milestone(MILESTONES[1]).click();
    await page.clock.runFor(120_000);
    await expect.poll(() => api.callsTo(SYNC).length).toBeGreaterThan(1);
    expect(await toasts()).toEqual([offline]);

    api.reply(SYNC);
    await comeBackOnline(page);
    await expect(shell.toast).toHaveText(BACK);
    await page.clock.runFor(120_000);
    expect(await toasts()).toEqual([offline, BACK]);
  });
}

const LOST = [
  {
    when: 'the server refused them',
    expected: null,
    lose: (api: ApiDouble) =>
      api.on(SYNC, (call) => {
        const batch = call.body as SentBatch;
        const answer = api
          .progressOf(STUDENT.id)
          .sync({ ...batch, operations: [] }, api.contentVersion);
        const results = batch.operations.map(({ id }) => ({ id, status: 'rejected' }));
        return { ...answer, json: { ...(answer.json as object), results } };
      }),
  },
  {
    when: 'another device erased the progress',
    expected: /status of 409/,
    lose: (api: ApiDouble) => api.progressOf(STUDENT.id).reset(1, START.toISOString()),
  },
];

for (const { when, expected, lose } of LOST) {
  test(`coming back says nothing about the changes arriving when ${when}`, async ({
    shell,
    project,
    account,
    api,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the connection is down');
    if (expected !== null) pageIssues.expectIssue(expected, 'the queue is of an older epoch');
    const toasts = await recordToasts(page);
    await page.clock.install({ time: START });
    api.reply(SYNC, ...DOWN);
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONES[0]).click();
    await page.clock.runFor(2_500);
    await expect(shell.toast).toContainText('Sin conexión');

    lose(api);
    api.reply(SYNC);
    await comeBackOnline(page);
    await account.open();
    await expect(account.progress).toHaveText('Sincronizado con tu cuenta');
    expect(await toasts()).toHaveLength(1);
  });
}

test('opening without the server says nothing, nor does finding it again', async ({
  shell,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the progress cannot be asked for');
  const toasts = await recordToasts(page);
  await page.clock.install({ time: START });
  api.reply(PHOTO, ...DOWN);
  await shell.goto(urls.view('proyecto'));
  await page.clock.runFor(120_000);
  await expect.poll(() => api.callsTo(PHOTO).length).toBeGreaterThan(1);

  api.reply(PHOTO);
  const asked = api.callsTo(PHOTO).length;
  await comeBackOnline(page);
  await expect.poll(() => api.callsTo(PHOTO).length).toBeGreaterThan(asked);
  expect(await toasts()).toEqual([]);
});

test('with everything up to date a change says nothing', async ({ shell, project, api, page }) => {
  const toasts = await recordToasts(page);
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONES[0]).click();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
  // The answer comes in real time: the clock would run past the limit of the request.
  await expect(shell.accountStatus).toHaveText('Sincronizado con tu cuenta');
  await page.clock.runFor(120_000);
  expect(await toasts()).toEqual([]);
});

test('the footer stops saying the browser keeps the progress when the computer becomes shared', async ({
  shell,
  account,
}) => {
  await shell.goto(urls.view('proyecto'));
  await expect(shell.saveStatus('Guardado en este navegador')).toBeVisible();
  await account.open();
  await account.sharedComputer().click();
  await account.button('Activar y borrar').click();
  await expect(account.sharedComputer()).toBeChecked();
  await expect(shell.saveStatus('Exportá para conservar tu avance')).toBeVisible();
});

const FOOT_STATES: ReadonlyArray<{
  line: string;
  family: 'synced' | 'pending' | 'problem';
  reply: ApiReply | 'held' | 'answered';
  issue?: RegExp;
}> = [
  { line: 'Sincronizado con tu cuenta', family: 'synced', reply: 'answered' },
  { line: 'Enviando a tu cuenta…', family: 'pending', reply: 'held' },
  {
    line: 'Sin conexión con el taller',
    family: 'problem',
    reply: { status: 0, abort: true },
    issue: /net::ERR_FAILED/,
  },
  {
    line: 'No pudimos sincronizar',
    family: 'problem',
    reply: { status: 500, json: errorBody('server_error') },
    issue: /status of 500/,
  },
  {
    line: 'Sesión vencida',
    family: 'problem',
    reply: { status: 401, json: errorBody('unauthenticated') },
    issue: /status of 401/,
  },
  {
    line: 'Pestaña vieja',
    family: 'problem',
    reply: { status: 426, json: errorBody('client_outdated') },
    issue: /status of 426/,
  },
];

for (const { line, family, reply, issue } of FOOT_STATES) {
  test(`the foot of the workshop says «${line}» under what the browser keeps`, async ({
    shell,
    project,
    api,
    page,
    pageIssues,
  }) => {
    if (issue) pageIssues.expectIssue(issue, 'the sync fails on purpose');
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const answered = (call: ApiCall) =>
      api.progressOf(STUDENT.id).sync(call.body as SentBatch, api.contentVersion);
    api.on(SYNC, async (call) => {
      if (reply === 'held') await held;
      else if (reply !== 'answered') return reply;
      return answered(call);
    });
    await page.clock.install({ time: START });
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONES[0]).click();
    await page.clock.runFor(2_500);

    await expect(shell.accountStatus).toHaveText(line);
    await expect(shell.accountStatus.locator('.status-dot')).toHaveClass(
      new RegExp(`account-status-dot--${family}`),
    );
    await expect(shell.saveStatus('Guardado en este navegador')).toBeVisible();
    release();
  });
}
