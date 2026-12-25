import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { SentBatch } from '../fixtures/account-progress';
import type { ApiCall, ApiDouble, ApiReply } from '../fixtures/api-double';
import { STUDENT, errorBody } from '../lib/api-contract';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { urls } from '../lib/urls';
import { MethodPage } from '../pages/method';
import { ShellPage } from '../pages/shell';

const MILESTONES = ['Un lugar para guardar cosas', 'Tu programa entiende comandos'] as const;
const OTHER_STUDENT = { ...STUDENT, id: 52, name: 'Beto', email: 'beto@x.com' };
const PASSWORD = 'una frase larga para el taller';
const SYNC = 'POST /api/sync';
const START = new Date('2026-10-29T13:00:00.000Z');
const ERASED_AT = '2026-10-29T12:00:00.000Z';
const ERASED =
  'Tu progreso se borró desde otra pestaña o dispositivo hoy a las 9:00. Te mostramos tu cuenta como quedó.';
const EXPIRED =
  'Tu sesión venció. Tus cambios quedan en este navegador y llegan a tu cuenta cuando vuelvas a ingresar.';
const OUTDATED = 'Esta pestaña quedó vieja. Recargá la página para seguir sincronizando.';
const DOWNLOAD = 'Descargar lo que no se envió';
// The send waits two seconds after the last keystroke.
const SENT = { timeout: 10_000 };

const down = (): ApiReply => ({ status: 0, abort: true });

interface Twisted {
  readonly skewMs?: number;
  readonly refused?: boolean;
}

// The answer of the double, from a server whose clock differs or that refuses the changes.
function answer(api: ApiDouble, call: ApiCall, { skewMs = 0, refused = false }: Twisted): ApiReply {
  const batch = call.body as SentBatch;
  const account = api.progressOf(STUDENT.id);
  const operations = refused ? [] : batch.operations;
  const reply = account.sync({ ...batch, operations }, api.contentVersion);
  const results = refused
    ? batch.operations.map(({ id }) => ({ id, status: 'rejected' }))
    : (reply.json as { results: unknown }).results;
  const serverTime = new Date(Date.parse(batch.sentAt) - skewMs).toISOString();
  return { ...reply, json: { ...(reply.json as object), results, serverTime } };
}

function dialogsSeen(page: Page): string[] {
  const seen: string[] = [];
  page.on('dialog', (dialog) => {
    seen.push(dialog.type());
    void dialog.accept();
  });
  return seen;
}

async function blockTabStorage(page: Page): Promise<void> {
  await page.context().addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage is blocked', 'SecurityError');
      },
    });
  });
}

async function comeBackOnline(page: Page): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.clock.runFor(5_000);
}

test.describe('a progress erased from another device', () => {
  test.beforeEach(async ({ shell, project, api, page, pageIssues }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the changes wait while the erasure happens');
    pageIssues.expectIssue(/status of 409/, 'the queue is of an older epoch');
    await page.clock.install({ time: START });
    api.on(SYNC, down);
    await shell.goto(urls.view('proyecto'));
    for (const milestone of MILESTONES) await project.milestone(milestone).click();
    await page.clock.runFor(2_500);
    // A send has to fail before the erasure: with the machine busy it may not have left yet.
    await expect.poll(() => api.callsTo(SYNC).length).toBeGreaterThan(0);
    api.progressOf(STUDENT.id).reset(1, ERASED_AT);
    api.on(SYNC, (call) => answer(api, call, {}));
    await comeBackOnline(page);
  });

  test('is told once, with a copy that is discarded only when confirmed', async ({
    shell,
    page,
  }) => {
    const text = `${ERASED} 2 cambios de esta pestaña no llegaron a enviarse antes del borrado, y guardamos una copia.`;
    await expect(shell.syncParagraphs).toHaveText([text]);

    const download = page.waitForEvent('download');
    await shell.syncButton('Descargar la copia').click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^taller-cambios-sin-enviar-\d{4}-\d{2}-\d{2}\.json$/);
    const content = JSON.parse(await readFile(await file.path(), 'utf8')) as {
      epoch: number;
      operations: unknown[];
    };
    expect(content).toMatchObject({ epoch: 1 });
    expect(content.operations).toHaveLength(2);

    await page.reload();
    await expect(shell.syncParagraphs).toHaveText([text]);
    await shell.syncButton('Descartar la copia').click();
    await expect(shell.syncButton('Cancelar')).toBeFocused();
    await shell.syncButton('Cancelar').click();
    await expect(shell.syncButton('Descartar la copia')).toBeFocused();
    await shell.syncButton('Descartar la copia').click();
    await shell.syncButton('Descartar').click();
    await expect(shell.syncNotices).toBeEmpty();
    await page.reload();
    await expect(shell.heading('proyecto')).toBeVisible();
    await expect(shell.syncNotices).toBeEmpty();
  });
});

test('«Borrar todo» in another tab of the browser is told, without a word of an arrival', async ({
  shell,
  project,
  api,
  otherTab,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the connection is down in this tab');
  await shell.goto(urls.view('proyecto'));
  await new ShellPage(otherTab.page).goto(urls.view('metodo'));
  await shell.page.route('**/api/sync', (route) => route.abort());
  await project.milestone(MILESTONES[0]).click();
  await expect(shell.toast).toContainText('Sin conexión', SENT);

  await new MethodPage(otherTab.page).resetEverything();

  await expect(shell.syncParagraphs).toContainText(
    'Tu progreso se borró desde otra pestaña o dispositivo',
  );
  await expect(new ShellPage(otherTab.page).syncNotices).toBeEmpty();
  await expect(shell.toast).not.toContainText('Listo');
  expect(api.callsTo('POST /api/progress/reset')).toHaveLength(1);
});

test('an expired session offers to sign in, and the same account goes on', async ({
  shell,
  project,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the session expired');
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  api.account = null;
  await project.milestone(MILESTONES[0]).click();
  await page.clock.runFor(2_500);
  await expect(shell.syncParagraphs).toHaveText([EXPIRED]);
  // The student goes on: the access does not open by itself.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await project.milestone(MILESTONES[1]).click();

  await shell.syncButton('Ingresar').click();
  const access = page.getByRole('dialog');
  await access.getByLabel('Email', { exact: true }).fill(STUDENT.email);
  await access.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await access.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.clock.runFor(5_000);

  await expect(shell.syncNotices).toBeEmpty();
  await expect(shell.toast).toHaveText('Listo: tus cambios llegaron a tu cuenta.');
  await expect(project.milestone(MILESTONES[1])).toBeChecked();
});

async function signInAgain(shell: ShellPage): Promise<void> {
  await shell.syncButton('Ingresar').click();
  const access = shell.page.getByRole('dialog');
  await access.getByLabel('Email', { exact: true }).fill(STUDENT.email);
  await access.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await access.getByRole('button', { name: 'Ingresar', exact: true }).click();
}

for (const where of ['the browser', 'the memory of a shared computer'] as const) {
  test(`signing in on one tab wakes the other one, with its changes in ${where}`, async ({
    shell,
    project,
    api,
    storage,
    otherTab,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the session expired');
    otherTab.issues.expectIssue(/status of 401/, 'the session expired');
    if (where !== 'the browser') {
      await storage.seedRaw({ [`taller-v2-compartida:${STUDENT.id}`]: '1' });
    }
    await shell.goto(urls.view('proyecto'));
    const other = new ShellPage(otherTab.page);
    await other.goto(urls.view('proyecto'));
    api.account = null;
    await project.milestone(MILESTONES[0]).click();
    await otherTab.page.getByRole('checkbox', { name: `Completar hito: ${MILESTONES[1]}` }).click();
    await expect(shell.syncParagraphs).toContainText('Tu sesión venció', SENT);
    await expect(other.syncParagraphs).toContainText('Tu sesión venció', SENT);

    await signInAgain(shell);

    await expect(other.syncNotices).toBeEmpty(SENT);
    const account = api.progressOf(STUDENT.id);
    await expect
      .poll(() => account.row('route.marks', 'milestone', 'rust-commands')?.marked, SENT)
      .toBe(true);
  });
}

test('an account disabled and enabled again sends what waited after signing in', async ({
  shell,
  project,
  api,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 403/, 'the account is disabled');
  await shell.goto(urls.view('proyecto'));
  api.on(SYNC, () => ({ status: 403, json: errorBody('account_disabled') }));
  await project.milestone(MILESTONES[0]).click();
  await expect(shell.syncParagraphs).toContainText('Tu sesión venció', SENT);
  api.on(SYNC, (call) => answer(api, call, {}));

  await signInAgain(shell);

  await expect(shell.syncNotices).toBeEmpty(SENT);
  const account = api.progressOf(STUDENT.id);
  await expect
    .poll(() => account.row('route.marks', 'milestone', 'rust-memory')?.marked, SENT)
    .toBe(true);
});

async function signInAsSomeoneElse(api: ApiDouble, shell: ShellPage): Promise<void> {
  api.signInAccount = OTHER_STUDENT;
  await shell.syncButton('Ingresar').click();
  const access = shell.page.getByRole('dialog');
  await access.getByLabel('Email', { exact: true }).fill(OTHER_STUDENT.email);
  await access.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await access.getByRole('button', { name: 'Ingresar', exact: true }).click();
}

async function expire(shell: ShellPage, api: ApiDouble): Promise<void> {
  await shell.goto(urls.view('proyecto'));
  api.account = null;
  for (const milestone of MILESTONES) {
    await shell.page.getByRole('checkbox', { name: `Completar hito: ${milestone}` }).click();
  }
  await expect(shell.syncParagraphs).toContainText('Tu sesión venció', SENT);
}

test('signing in with another account reloads without questions when the browser keeps the changes', async ({
  shell,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the session expired');
  await expire(shell, api);
  const dialogs = dialogsSeen(page);
  await markDocument(page);

  await Promise.all([page.waitForEvent('load'), signInAsSomeoneElse(api, shell)]);

  await expect(shell.heading('proyecto')).toBeVisible();
  expect(await documentWasReloaded(page)).toBe(true);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(dialogs).toEqual([]);
});

test('signing in with another account offers the copy first when the changes are only in memory', async ({
  shell,
  api,
  storage,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the session expired');
  await storage.block();
  await expire(shell, api);
  const dialogs = dialogsSeen(page);

  await signInAsSomeoneElse(api, shell);

  await expect(shell.accountChangedDialog).toContainText(
    'La cuenta anterior tiene 2 cambios en esta pestaña',
  );
  await expect(page.getByRole('alertdialog')).toHaveCount(1);
  const download = page.waitForEvent('download');
  await shell.accountChangedDialog.getByRole('button', { name: DOWNLOAD }).click();
  await download;
  await Promise.all([
    page.waitForEvent('load'),
    shell.accountChangedDialog.getByRole('button', { name: 'Seguir' }).click(),
  ]);
  await expect(shell.heading('proyecto')).toBeVisible();
  expect(dialogs).toEqual([]);
});

const staleTab = (): ApiReply => ({ status: 409, json: errorBody('client_outdated') });

test('a stale tab says so in the words of the server and reloads on request', async ({
  shell,
  project,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the tab is stale');
  api.on(SYNC, staleTab);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONES[0]).click();
  await expect(shell.syncParagraphs).toHaveText([OUTDATED], SENT);
  await expect(shell.syncNotices.getByRole('button')).toHaveText(['Recargar']);
  const dialogs = dialogsSeen(page);
  await markDocument(page);
  await Promise.all([page.waitForEvent('load'), shell.syncButton('Recargar').click()]);
  expect(await documentWasReloaded(page)).toBe(true);
  expect(dialogs).toEqual([]);
});

test('a stale tab of a shared computer loses nothing by reloading, and says no such thing', async ({
  shell,
  project,
  api,
  storage,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the tab is stale');
  await storage.seedRaw({ [`taller-v2-compartida:${STUDENT.id}`]: '1' });
  api.on(SYNC, staleTab);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONES[0]).click();
  await expect(shell.syncParagraphs).toHaveText([OUTDATED], SENT);
  await expect(shell.syncNotices.getByRole('button')).toHaveText(['Recargar']);
});

test('a stale tab that cannot keep its changes offers them before reloading', async ({
  shell,
  project,
  api,
  storage,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the tab is stale');
  await storage.block();
  await blockTabStorage(page);
  api.on(SYNC, staleTab);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONES[0]).click();
  await expect(shell.syncParagraphs).toHaveText(
    [`${OUTDATED} Al recargar se pierde 1 cambio que no se envió.`],
    SENT,
  );
  const download = page.waitForEvent('download');
  await shell.syncButton(DOWNLOAD).click();
  await download;
});

function refusedText(count: number): string {
  return count === 1
    ? '1 cambio no se pudo guardar en tu cuenta. Por ahora sigue en este navegador, pero puede perderse. Si se repite, avisale a quien administra el taller.'
    : `${count} cambios no se pudieron guardar en tu cuenta. Por ahora siguen en este navegador, pero pueden perderse. Si se repite, avisale a quien administra el taller.`;
}

test('refused changes add up in one notice until «Entendido», and stay in the browser', async ({
  shell,
  project,
  api,
  page,
}) => {
  await page.clock.install({ time: START });
  api.on(SYNC, (call) => answer(api, call, { refused: true }));
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONES[0]).click();
  await page.clock.runFor(2_500);
  await expect(shell.syncParagraphs).toHaveText([refusedText(1)]);
  await project.milestone(MILESTONES[1]).click();
  await page.clock.runFor(2_500);
  await expect(shell.syncParagraphs).toHaveText([refusedText(2)]);
  await shell.syncButton('Entendido').click();
  await expect(shell.syncNotices).toBeEmpty();
  await expect(page.locator('#main')).toBeFocused();
  await expect(project.milestone(MILESTONES[0])).toBeChecked();
});

test.describe('the clock of the device', () => {
  const warning = (how: string): string =>
    `El reloj de este dispositivo está ${how}. Tus cambios se guardan igual, pero pueden perder contra los de otro dispositivo. Corregí la fecha y la hora del dispositivo.`;

  // Each call of it is one answer from a server that sees this much skew.
  async function skewed(page: Page, api: ApiDouble, skewMs: number): Promise<void> {
    api.on(SYNC, (call) => answer(api, call, { skewMs }));
    const asked = api.callsTo(SYNC).length;
    await page.getByRole('checkbox', { name: `Completar hito: ${MILESTONES[0]}` }).click();
    await page.clock.runFor(2_500);
    await expect.poll(() => api.callsTo(SYNC).length).toBeGreaterThan(asked);
  }

  test.beforeEach(async ({ shell, page }) => {
    await page.clock.install({ time: START });
    await shell.goto(urls.view('proyecto'));
  });

  for (const skewMs of [120_000, -120_000]) {
    test(`says nothing of ${skewMs} ms`, async ({ shell, api, page }) => {
      await skewed(page, api, skewMs);
      await expect(shell.syncNotices).toBeEmpty();
    });
  }

  for (const [skewMs, how] of [
    [150_000, '3 minutos adelantado'],
    [-150_000, '3 minutos atrasado'],
  ] as const) {
    test(`says it is ${how}`, async ({ shell, api, page }) => {
      await skewed(page, api, skewMs);
      await expect(shell.syncParagraphs).toHaveText([warning(how)]);
    });
  }

  test('stops warning by itself once it is right again', async ({ shell, api, page }) => {
    await skewed(page, api, 300_000);
    await expect(shell.syncParagraphs).toHaveText([warning('5 minutos adelantado')]);
    await skewed(page, api, 60_000);
    await expect(shell.syncNotices).toBeEmpty();
  });

  test('does not warn again in a document where it was understood', async ({
    shell,
    api,
    page,
  }) => {
    await skewed(page, api, 300_000);
    await shell.syncButton('Entendido').click();
    await skewed(page, api, -300_000);
    await expect(shell.syncNotices).toBeEmpty();
  });
});

for (const width of [320, 390]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 760 } });

    test('the notices wrap, keep their order and are reached with the keyboard', async ({
      shell,
      project,
      api,
      page,
      pageIssues,
    }) => {
      pageIssues.expectIssue(/status of 401/, 'the session expired');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: START });
      api.on(SYNC, (call) => answer(api, call, { refused: true, skewMs: 300_000 }));
      await shell.goto(urls.view('proyecto'));
      await project.milestone(MILESTONES[0]).click();
      await page.clock.runFor(2_500);
      await expect(shell.syncParagraphs).toHaveCount(2);
      api.on(SYNC, () => ({ status: 401, json: errorBody('unauthenticated') }));
      await project.milestone(MILESTONES[1]).click();
      await page.clock.runFor(2_500);

      await expect(shell.syncParagraphs).toHaveText([
        /^Tu sesión venció/,
        /^1 cambio no se pudo guardar/,
        /^El reloj/,
      ]);
      await expect(project.milestone(MILESTONES[1])).toBeFocused();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const motion = await shell.syncButton('Ingresar').evaluate((element) => {
        const { transitionDuration, animationName } = getComputedStyle(element);
        return { transitionDuration, animationName };
      });
      expect(motion).toEqual({ transitionDuration: '0s', animationName: 'none' });

      await shell.syncButton('Ingresar').focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(shell.syncParagraphs).toHaveCount(2);
      await expect(shell.syncButton('Ingresar')).toBeFocused();
      await shell.syncButton('Entendido').focus();
      await page.keyboard.press('Space');
      await expect(shell.syncParagraphs).toHaveCount(1);
      await expect(shell.syncButton('Ingresar')).toBeFocused();

      await page.emulateMedia({ media: 'print' });
      await expect(shell.syncNotices).toBeHidden();
      await page.emulateMedia({ media: 'screen' });
      await page.getByRole('link', { name: 'Ir al contenido' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('#main')).toBeFocused();
    });
  });
}
