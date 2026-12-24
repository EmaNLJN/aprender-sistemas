import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import type { ApiCall, ApiDouble, ApiReply } from '../fixtures/api-double';
import { expect, test } from '../fixtures';
import type { StorageControl } from '../fixtures/storage-control';
import { STUDENT, errorBody } from '../lib/api-contract';
import { frozenProgress } from '../lib/curriculum';
import { urls } from '../lib/urls';
import type { AccountPage } from '../pages/account';
import type { ProjectPage } from '../pages/project';
import type { ShellPage } from '../pages/shell';

const SYNC = 'POST /api/sync';
const LOGOUT = 'POST /api/auth/logout';
const OFFLINE: ApiReply = { status: 0, abort: true };
const FIRST = 'Un lugar para guardar cosas';
const SHARED_MODE = `taller-v2-compartida:${STUDENT.id}`;
const SPACE = `taller-v2:${STUDENT.id}:`;
const QUEUE = `${SPACE}cola`;
const OTHER_QUEUE = 'taller-v2:8:cola';
const OTHERS = {
  ...frozenProgress,
  [OTHER_QUEUE]: JSON.stringify({
    format: 1,
    touchedAt: new Date().toISOString(),
    operations: [{ id: 'from-another-account' }],
  }),
  // So the v1 keys are not offered to this account.
  'taller-v1-importado-marca': '{"userId":8}',
};
const OFFLINE_ISSUE = /net::ERR_FAILED/;

interface Screens {
  readonly shell: ShellPage;
  readonly project: ProjectPage;
  readonly account: AccountPage;
}

function answered(api: ApiDouble, call: ApiCall): ApiReply {
  const batch = call.body as Parameters<ReturnType<ApiDouble['progressOf']>['sync']>[0];
  return api.progressOf(STUDENT.id).sync(batch, api.contentVersion);
}

// A change that the server never receives, and «Salir» pressed on it.
async function leaveWithAChange(api: ApiDouble, { shell, project, account }: Screens) {
  api.on(SYNC, () => OFFLINE);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(FIRST).check();
  await account.open();
  await account.signOut();
  await expect(account.question).toBeVisible();
}

function keysOfTheAccount(snapshot: Record<string, string>): string[] {
  return Object.keys(snapshot).filter((key) => key.startsWith(SPACE));
}

async function tabKeys(page: Page): Promise<string[]> {
  const keys = await page.evaluate(() => Object.keys(sessionStorage));
  return keys.filter((key) => key.startsWith(SPACE));
}

async function queuedIn(storage: StorageControl): Promise<number> {
  const text = (await storage.rawSnapshot())[QUEUE];
  return text === undefined ? 0 : (JSON.parse(text) as { operations: unknown[] }).operations.length;
}

test.describe('«Salir» with everything sent', () => {
  test('waits for the changes on their way before it closes the session', async ({
    api,
    shell,
    project,
    account,
    access,
    storage,
  }) => {
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    api.on(SYNC, async (call) => {
      await held;
      return answered(api, call);
    });
    await shell.goto(urls.view('proyecto'));
    await project.milestone(FIRST).check();
    await project.milestoneChecks().nth(1).check();
    await account.open();
    await account.signOut();

    await expect(account.button('Enviando tus cambios…')).toBeDisabled();
    expect(api.callsTo(LOGOUT)).toHaveLength(0);
    release();

    await expect(access.heading('Ingresá al taller')).toBeVisible();
    expect(api.callsTo(LOGOUT)).toHaveLength(1);
    expect(keysOfTheAccount(await storage.rawSnapshot())).toEqual([]);
  });
});

test.describe('«Salir» with changes that did not leave', () => {
  test.beforeEach(({ pageIssues }) => {
    pageIssues.expectIssue(OFFLINE_ISSUE, 'the sync cannot reach the server');
  });

  test('«Conservarlos y salir» keeps them and sends them on the next sign-in', async ({
    api,
    shell,
    project,
    account,
    access,
    storage,
  }) => {
    await storage.seedRaw(OTHERS);
    await leaveWithAChange(api, { shell, project, account });
    await expect(account.question).toContainText(
      '1 cambio no se pudo enviar: no hay conexión con el taller.',
    );

    await account.questionButton('Conservarlos y salir').click();
    await expect(access.heading('Ingresá al taller')).toBeVisible();

    expect(await queuedIn(storage)).toBe(1);
    const kept = await storage.rawSnapshot();
    for (const [key, text] of Object.entries(OTHERS)) expect(kept[key]).toBe(text);

    const sent: unknown[] = [];
    api.on(SYNC, (call) => {
      sent.push(call.body);
      return answered(api, call);
    });
    await access.signIn(STUDENT.email, 'una contraseña larga de prueba');
    await expect.poll(() => sent.length).toBeGreaterThan(0);
    expect(sent[0]).toMatchObject({
      operations: [{ kind: 'milestone', itemKey: 'rust-memory', marked: true }],
    });
  });

  test('«Descartarlos y salir» leaves nothing of the account and the rest untouched', async ({
    api,
    shell,
    project,
    account,
    access,
    storage,
    page,
  }) => {
    await storage.seedRaw(OTHERS);
    await leaveWithAChange(api, { shell, project, account });

    await account.questionButton('Descartarlos y salir').click();
    await expect(access.heading('Ingresá al taller')).toBeVisible();

    const stored = await storage.rawSnapshot();
    expect(keysOfTheAccount(stored)).toEqual([]);
    expect(await tabKeys(page)).toEqual([]);
    for (const [key, text] of Object.entries(OTHERS)) expect(stored[key]).toBe(text);
  });

  test('on a shared computer it offers no keeping and leaves nothing in the tab or the browser', async ({
    api,
    shell,
    project,
    account,
    access,
    storage,
    page,
  }) => {
    await storage.seedRaw({ [SHARED_MODE]: '1' });
    await leaveWithAChange(api, { shell, project, account });
    await expect(account.questionButton('Conservarlos y salir')).toHaveCount(0);
    expect(await tabKeys(page)).not.toEqual([]);

    await account.questionButton('Salir sin enviarlos').click();
    await expect(access.heading('Ingresá al taller')).toBeVisible();

    expect(keysOfTheAccount(await storage.rawSnapshot())).toEqual([]);
    expect(await tabKeys(page)).toEqual([]);
  });

  test('with the storage blocked, downloads a copy and then leaves without sending', async ({
    api,
    shell,
    project,
    account,
    access,
    storage,
    page,
  }) => {
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    await storage.block();
    await leaveWithAChange(api, { shell, project, account });
    await expect(account.questionButton('Conservarlos y salir')).toHaveCount(0);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      account.questionButton('Descargar una copia').click(),
    ]);
    const file = JSON.parse(await readFile((await download.path())!, 'utf8')) as {
      userId: number;
      operations: unknown[];
    };
    expect(file.userId).toBe(STUDENT.id);
    expect(file.operations).toMatchObject([{ kind: 'milestone', itemKey: 'rust-memory' }]);
    await expect(account.question).toBeVisible();
    expect(api.callsTo(LOGOUT)).toHaveLength(0);

    await account.questionButton('Salir sin enviarlos').click();
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    expect(await tabKeys(page)).toEqual([]);
    expect(dialogs).toEqual([]);
  });

  test('the downloaded copy is refused by «Importar una copia», before anything is sent', async ({
    api,
    shell,
    project,
    account,
    method,
    storage,
    page,
  }) => {
    await storage.seedRaw({ [SHARED_MODE]: '1' });
    await leaveWithAChange(api, { shell, project, account });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      account.questionButton('Descargar una copia').click(),
    ]);
    const text = await readFile((await download.path())!, 'utf8');
    await account.questionButton('Volver al taller').click();
    await account.button('Volver al taller').click();

    await shell.openFromMenu('metodo');
    await method.importCopy(text);

    await expect(shell.toast).toHaveText(
      'Ese archivo es una copia de cambios sin enviar: el taller no lo puede importar.',
    );
    expect(api.callsTo('POST /api/progress/import')).toHaveLength(0);
  });

  test('«Volver al taller» and Esc keep the session, the changes and the focus', async ({
    api,
    shell,
    project,
    account,
    storage,
    page,
  }) => {
    await leaveWithAChange(api, { shell, project, account });
    await expect(account.questionButton('Volver al taller')).toBeFocused();

    for (const leave of [
      () => account.questionButton('Volver al taller').click(),
      () => page.keyboard.press('Escape'),
    ]) {
      await leave();
      await expect(account.question).toBeHidden();
      await expect(account.dialog).toBeVisible();
      await expect(account.button('Salir')).toBeFocused();
      expect(api.callsTo(LOGOUT)).toHaveLength(0);
      expect(await queuedIn(storage)).toBe(1);
      await account.signOut();
      await expect(account.question).toBeVisible();
    }
  });

  test('a sign-out that fails discards nothing, and the retry applies the choice', async ({
    api,
    shell,
    project,
    account,
    access,
    storage,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 500/, 'the first sign-out fails');
    api.reply(LOGOUT, { status: 500, json: errorBody('server_error') });
    await leaveWithAChange(api, { shell, project, account });

    await account.questionButton('Descartarlos y salir').click();
    await expect(account.dialog.getByRole('alert')).toContainText('No pudimos cerrar la sesión.');
    expect(await queuedIn(storage)).toBe(1);

    await account.button('Reintentar').click();
    await account.questionButton('Descartarlos y salir').click();
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    expect(keysOfTheAccount(await storage.rawSnapshot())).toEqual([]);
  });
});

// «Salir» on a change that stays on its way until the test lets it fail, with «Tu cuenta» closed.
async function leaveAndCloseTheAccount(api: ApiDouble, { shell, project, account }: Screens) {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.on(SYNC, async () => {
    await held;
    return OFFLINE;
  });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(FIRST).check();
  await account.open();
  await account.signOut();
  await expect(account.button('Enviando tus cambios…')).toBeDisabled();
  await account.button('Volver al taller').click();
  await expect(account.dialog).toBeHidden();
  return release;
}

for (const { computer, stored, choice } of [
  { computer: 'the browser of the student', stored: {}, choice: 'Descartarlos y salir' },
  {
    computer: 'a shared computer',
    stored: { [SHARED_MODE]: '1' },
    choice: 'Salir sin enviarlos',
  },
]) {
  test.describe(`«Tu cuenta» closed while «Salir» sends, on ${computer}`, () => {
    test.beforeEach(async ({ storage, pageIssues }) => {
      pageIssues.expectIssue(OFFLINE_ISSUE, 'the sync cannot reach the server');
      await storage.seedRaw(stored);
    });

    test('asks over the workshop, and gives the focus back to «Tu cuenta»', async ({
      api,
      shell,
      project,
      account,
    }) => {
      const release = await leaveAndCloseTheAccount(api, { shell, project, account });

      release();
      await expect(account.question).toBeVisible();
      await expect(account.dialog).toBeHidden();
      await account.questionButton('Volver al taller').click();

      await expect(account.question).toBeHidden();
      await expect(account.entry).toBeFocused();
      expect(api.callsTo(LOGOUT)).toHaveLength(0);
    });

    test('is still sending when opened again, and leaves with the answer', async ({
      api,
      shell,
      project,
      account,
      access,
      storage,
      page,
    }) => {
      const release = await leaveAndCloseTheAccount(api, { shell, project, account });
      await account.open();
      await expect(account.button('Enviando tus cambios…')).toBeDisabled();

      release();
      await account.questionButton(choice).click();

      await expect(access.heading('Ingresá al taller')).toBeVisible();
      expect(keysOfTheAccount(await storage.rawSnapshot())).toEqual([]);
      expect(await tabKeys(page)).toEqual([]);
    });
  });
}

test('the question that interrupts takes no key meant for the page, and gives the focus back', async ({
  api,
  shell,
  account,
  method,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(OFFLINE_ISSUE, 'the sync cannot reach the server');
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.on(SYNC, async () => {
    await held;
    return OFFLINE;
  });
  await shell.goto(urls.view('metodo'));
  await method.nextNote.fill('una nota');
  await account.open();
  await account.signOut();
  await account.button('Volver al taller').click();
  await method.learnedNote.click();
  await page.keyboard.type('hoy entendí');

  release();
  const title = account.question.getByRole('heading');
  await expect(title).toBeFocused();
  await page.keyboard.type(' el préstamo\n');
  await expect(account.question).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(account.question).toBeHidden();
  await expect(method.learnedNote).toBeFocused();
  expect(api.callsTo(LOGOUT)).toHaveLength(0);
});

test('a sign-out that fails with «Tu cuenta» closed opens it again on the error', async ({
  api,
  shell,
  project,
  account,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 500/, 'the sign-out fails');
  api.reply(LOGOUT, { status: 500, json: errorBody('server_error') });
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  api.on(SYNC, async (call) => {
    await held;
    return answered(api, call);
  });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(FIRST).check();
  await account.open();
  await account.signOut();
  await account.button('Volver al taller').click();

  release();

  const alert = account.dialog.getByRole('alert');
  await expect(alert).toContainText('No pudimos cerrar la sesión.');
  await expect(alert).toBeFocused();
});

// The changes of the open question never reach the account: they are lost, not sent.
const LOSSES: ReadonlyArray<{
  name: string;
  why: string;
  issue?: RegExp;
  lose(api: ApiDouble): void;
}> = [
  {
    name: 'refused by the server',
    why: '1 cambio no se pudo enviar: el taller no lo aceptó.',
    lose(api) {
      api.on(SYNC, (call) => {
        const batch = call.body as Parameters<ReturnType<ApiDouble['progressOf']>['sync']>[0];
        const answer = api
          .progressOf(STUDENT.id)
          .sync({ ...batch, operations: [] }, api.contentVersion);
        const results = batch.operations.map(({ id }) => ({
          id,
          status: 'rejected',
          reason: 'out_of_range',
        }));
        return { ...answer, json: { ...(answer.json as object), results } };
      });
    },
  },
  {
    name: 'erased from another device',
    why: '1 cambio no se pudo enviar: tu progreso se borró desde otra pestaña o dispositivo.',
    issue: /status of 409/,
    lose(api) {
      api.progressOf(STUDENT.id).reset(1, new Date().toISOString());
      api.on(SYNC, (call) => answered(api, call));
    },
  },
];

for (const { name, why, issue, lose } of LOSSES) {
  for (const [computer, stored] of [
    ['the browser of the student', {}],
    ['a shared computer', { [SHARED_MODE]: '1' }],
  ] as const) {
    test(`the question stays open when the changes are ${name}, on ${computer}`, async ({
      api,
      shell,
      project,
      account,
      storage,
      page,
      pageIssues,
    }) => {
      pageIssues.expectIssue(OFFLINE_ISSUE, 'the sync cannot reach the server');
      if (issue) pageIssues.expectIssue(issue, 'another epoch');
      await storage.seedRaw(stored);
      await leaveWithAChange(api, { shell, project, account });

      lose(api);
      // Behind the modal question, where no role reaches.
      await expect(page.locator('.account-progress dd')).toHaveText('Sincronizado con tu cuenta', {
        timeout: 20_000,
      });

      await expect(account.question).toContainText(why);
      await expect(account.questionButton('Conservarlos y salir')).toHaveCount(0);
      await expect(account.questionButton('Salir sin enviarlos')).toBeVisible();
      expect(api.callsTo(LOGOUT)).toHaveLength(0);
    });

    test(`«Salir» asks before closing when what it sends is ${name}, on ${computer}`, async ({
      api,
      shell,
      project,
      account,
      storage,
      pageIssues,
    }) => {
      pageIssues.expectIssue(OFFLINE_ISSUE, 'the sync cannot reach the server');
      if (issue) pageIssues.expectIssue(issue, 'another epoch');
      await storage.seedRaw(stored);
      api.on(SYNC, () => OFFLINE);
      await shell.goto(urls.view('proyecto'));
      await project.milestone(FIRST).check();
      await expect.poll(() => api.callsTo(SYNC).length).toBeGreaterThan(0);
      await account.open();
      await expect(account.progress).toHaveText('Sin conexión con el taller');

      lose(api);
      await account.signOut();

      await expect(account.question).toContainText(why);
      await expect(account.questionButton('Conservarlos y salir')).toHaveCount(0);
      await expect(account.questionButton('Salir sin enviarlos')).toBeVisible();
      expect(api.callsTo(LOGOUT)).toHaveLength(0);
    });
  }
}

test('with another account in the session, «Salir sin enviarlos» leaves nothing of the first', async ({
  api,
  shell,
  project,
  account,
  storage,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the session is of another account');
  await storage.seedRaw({ [SHARED_MODE]: '1' });
  api.reply(LOGOUT, { status: 409, json: errorBody('account_mismatch') });
  await shell.goto(urls.view('proyecto'));
  api.account = { ...STUDENT, id: 52, name: 'Beto', email: 'beto@x.com' };
  await project.milestone(FIRST).check();
  await account.open();
  await expect(account.progress).toHaveText('La sesión cambió de cuenta');
  await account.signOut();
  await expect(account.question).toContainText('la sesión cambió de cuenta');
  expect(await tabKeys(page)).not.toEqual([]);

  await account.questionButton('Salir sin enviarlos').click();

  await expect(account.dialog.getByRole('alert')).toContainText(
    'La sesión cambió de cuenta: recargá la página.',
  );
  await expect(account.button('Recargar')).toBeVisible();
  expect(keysOfTheAccount(await storage.rawSnapshot())).toEqual([]);
  expect(await tabKeys(page)).toEqual([]);
});

test('with the session over, asks because of it and cleans after the 401', async ({
  api,
  shell,
  project,
  account,
  access,
  storage,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the session ended');
  const over = { status: 401, json: errorBody('unauthenticated') };
  api.on(SYNC, () => over);
  api.reply(LOGOUT, over);
  await shell.goto(urls.view('proyecto'));
  await project.milestone(FIRST).check();
  await account.open();
  await account.signOut();
  await expect(account.question).toContainText('tu sesión venció');
  // The double keeps its session after a queued 401: the next document would find it again.
  api.account = null;

  await account.questionButton('Descartarlos y salir').click();

  await expect(access.heading('Ingresá al taller')).toBeVisible();
  expect(api.callsTo(LOGOUT)).toHaveLength(1);
  expect(keysOfTheAccount(await storage.rawSnapshot())).toEqual([]);
});

const STATES: ReadonlyArray<{
  line: string;
  reply: ApiReply | 'held';
  issue?: RegExp;
}> = [
  { line: 'Enviando a tu cuenta…', reply: 'held' },
  { line: 'Sin conexión con el taller', reply: OFFLINE, issue: OFFLINE_ISSUE },
  {
    line: 'No pudimos sincronizar',
    reply: { status: 500, json: errorBody('server_error') },
    issue: /status of 500/,
  },
  {
    line: 'Sesión vencida',
    reply: { status: 401, json: errorBody('unauthenticated') },
    issue: /status of 401/,
  },
  {
    line: 'Pestaña vieja',
    reply: { status: 426, json: errorBody('client_outdated') },
    issue: /status of 426/,
  },
];

for (const width of [320, 390]) {
  test.describe(`«Tu progreso» at ${width} px`, () => {
    test.use({ viewport: { width, height: 720 } });

    test('says the account is up to date, without overflowing', async ({
      shell,
      account,
      page,
    }) => {
      await shell.goto(urls.view('proyecto'));
      await account.open();
      await expect(account.progress).toHaveText('Sincronizado con tu cuenta');
      await expect(account.dialog.getByRole('term')).toHaveText('Tu progreso');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });

    for (const { line, reply, issue } of STATES) {
      test(`says «${line}»`, async ({ api, shell, project, account, pageIssues }) => {
        if (issue) pageIssues.expectIssue(issue, 'the sync fails on purpose');
        let release = (): void => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        api.on(SYNC, async (call) => {
          if (reply !== 'held') return reply;
          await held;
          return answered(api, call);
        });
        await shell.goto(urls.view('proyecto'));
        await project.milestone(FIRST).check();
        await account.open();
        await expect(account.progress).toHaveText(line);
        release();
      });
    }
  });
}

test('the question fits in 320 px', async ({ api, shell, project, account, page, pageIssues }) => {
  pageIssues.expectIssue(OFFLINE_ISSUE, 'the sync cannot reach the server');
  await page.setViewportSize({ width: 320, height: 568 });
  await leaveWithAChange(api, { shell, project, account });

  const overflow = await account.question.evaluate(
    (element) => element.scrollWidth - element.clientWidth,
  );
  expect(overflow).toBe(0);
  await account.questionButton('Volver al taller').scrollIntoViewIfNeeded();
  await expect(account.questionButton('Volver al taller')).toBeInViewport();
});
