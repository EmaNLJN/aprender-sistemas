import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { ApiReply } from '../fixtures/api-double';
import {
  DELETION_MESSAGE,
  DELETION_UNKNOWN,
  EXPORT_FILE,
  answerConfirmation,
  answerDeletion,
  answerExport,
  reloadThrough,
} from '../lib/account-contract';
import { STUDENT, errorBody } from '../lib/api-contract';
import { RUST_01, runIdOf, waitingRun } from '../lib/compiler-results';
import { copySaved, readStoredCopy, watchCopySaved } from '../lib/content-copy';
import { isSession } from '../lib/content-portions';
import { urls } from '../lib/urls';
import type { AccountPage } from '../pages/account';

const CURRENT = 'una frase larga para el taller';
const NEW_PASSWORD = 'otra frase larga para cambiar';
const SIGN_IN = 'Ingresá al taller';
const SESSION_EXPIRED =
  'Tu sesión venció: volvé a ingresar para ejecutar. Tu código sigue guardado.';
const NETWORK_FAILURE = 'No pudimos conectar con el taller. Revisá tu conexión y probá de nuevo.';
const UNEXPECTED_FAILURE = 'El taller no respondió como esperábamos. Probá de nuevo en un rato.';
const LOST: ApiReply = { status: 0, abort: true };

interface Gate {
  readonly opened: Promise<void>;
  open(): void;
}

function createGate(): Gate {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}

function watchDownloads(page: Page): string[] {
  const names: string[] = [];
  page.on('download', (download) => names.push(download.suggestedFilename()));
  return names;
}

async function deleteTheAccount(account: AccountPage) {
  await account.open();
  const dialog = await account.openAction('Borrar mi cuenta');
  await account.confirmWithPassword('Borrar mi cuenta', CURRENT);
  return dialog;
}

test.describe('deleting the account while something else is going on', () => {
  test('a run in progress that gets a 401 does not put the sign-in over the deletion', async ({
    access,
    account,
    api,
    compiler,
    lab,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of the poll after the deletion');
    const answered = createGate();
    const runId = runIdOf(1);
    const poll = `GET /api/runs/${runId}` as const;
    await compiler.hold(RUST_01);
    answerConfirmation(api);
    api.on('DELETE /api/me', async () => {
      api.account = null;
      await answered.opened;
      return { status: 202, json: { data: { status: 'deleting' }, message: DELETION_MESSAGE } };
    });
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runCode();
    await expect.poll(() => api.callsTo(poll).length).toBeGreaterThan(0);
    const running = waitingRun(RUST_01, { status: 'running' }, { runId, attemptId: 101 });
    api.on(poll, () =>
      api.account === null
        ? { status: 401, json: errorBody('unauthenticated') }
        : { status: 200, json: { data: running } },
    );
    const dialog = await deleteTheAccount(account);
    // The lab shows this only after it has asked for the sign-in, and the DELETE is still held.
    await expect(lab.reviewLiveRegion()).toContainText(SESSION_EXPIRED);
    await expect(access.heading(SIGN_IN)).toBeHidden();
    answered.open();
    await expect(dialog.getByRole('status')).toHaveText(DELETION_MESSAGE);
    await expect(access.heading(SIGN_IN)).toBeHidden();
    await reloadThrough(page, () =>
      dialog.getByRole('button', { name: 'Entendido', exact: true }).click(),
    );
    await expect(access.heading(SIGN_IN)).toBeVisible();
  });
});

test.describe('deleting the account when the answer is lost', () => {
  test('without a session any more, it is deleted: the message, no copy and the sign-in', async ({
    access,
    account,
    api,
    context,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the lost answer of the deletion');
    answerConfirmation(api);
    api.on('DELETE /api/me', () => {
      api.account = null;
      return LOST;
    });
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    const dialog = await deleteTheAccount(account);
    await expect(dialog.getByRole('status')).toHaveText(DELETION_MESSAGE);
    await expect(access.heading(SIGN_IN)).toBeHidden();
    await expect.poll(() => readStoredCopy(page)).toBeNull();
    await reloadThrough(page, () =>
      dialog.getByRole('button', { name: 'Entendido', exact: true }).click(),
    );
    await expect(access.heading(SIGN_IN)).toBeVisible();
  });

  test('with the same account still in, it shows the failure and trying again works', async ({
    account,
    api,
    context,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the lost deletion');
    answerConfirmation(api);
    answerDeletion(api);
    api.reply('DELETE /api/me', LOST);
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    const sessionsBefore = api.callsTo('GET /api/session').length;
    const dialog = await deleteTheAccount(account);
    await expect(dialog.getByRole('alert')).toHaveText(NETWORK_FAILURE);
    expect(api.callsTo('GET /api/session')).toHaveLength(sessionsBefore + 1);
    expect(await readStoredCopy(page)).not.toBeNull();
    await dialog.getByRole('button', { name: 'Borrar mi cuenta', exact: true }).click();
    await expect(dialog.getByRole('status')).toHaveText(DELETION_MESSAGE);
    expect(api.callsTo('DELETE /api/me')).toHaveLength(2);
  });

  test('with nothing answering, it says that it cannot know and offers to reload', async ({
    access,
    account,
    api,
    context,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the server that stops answering');
    answerConfirmation(api);
    api.on('DELETE /api/me', () => LOST);
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    await page.route(isSession, (route) => route.abort());
    const dialog = await deleteTheAccount(account);
    await expect(dialog.getByRole('status')).toHaveText(DELETION_UNKNOWN);
    await expect(access.heading(SIGN_IN)).toBeHidden();
    await expect.poll(() => readStoredCopy(page)).toBeNull();
    await reloadThrough(page, () =>
      dialog.getByRole('button', { name: 'Recargar', exact: true }).click(),
    );
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
  });
});

test.describe('closing an action gives the focus back to its button', () => {
  test('with «Listo» after changing the password', async ({ account, api, shell }) => {
    api.on('PUT /api/me/password', () => ({ status: 200, json: { data: STUDENT } }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await dialog.getByRole('button', { name: 'Listo', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(account.button('Cambiar la contraseña')).toBeFocused();
  });

  test('with «Volver» after downloading the data', async ({ account, api, shell, page }) => {
    answerConfirmation(api);
    answerExport(api);
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Descargar mis datos');
    const downloading = page.waitForEvent('download');
    await account.confirmWithPassword('Descargar mis datos', CURRENT);
    await downloading;
    await dialog.getByRole('button', { name: 'Volver', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(account.button('Descargar mis datos')).toBeFocused();
  });

  test('with «×» in each of the three', async ({ account, shell }) => {
    await shell.goto(urls.view('recorrido'));
    await account.open();
    for (const action of [
      'Cambiar la contraseña',
      'Descargar mis datos',
      'Borrar mi cuenta',
    ] as const) {
      const dialog = await account.openAction(action);
      await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(account.button(action)).toBeFocused();
    }
  });
});

test.describe('closing while the server has not answered', () => {
  test('neither Esc nor «×» closes the password change, and the result shows up', async ({
    account,
    api,
    shell,
    page,
  }) => {
    const answered = createGate();
    api.on('PUT /api/me/password', async () => {
      await answered.opened;
      return { status: 200, json: { data: STUDENT } };
    });
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await expect.poll(() => api.callsTo('PUT /api/me/password').length).toBe(1);
    await expect(dialog.getByRole('button', { name: 'Cerrar', exact: true })).toBeDisabled();
    for (let press = 0; press < 4; press += 1) await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    answered.open();
    await expect(dialog.getByRole('status')).toHaveText(
      'Tu contraseña cambió. Cerramos tus otras sesiones; esta sigue abierta.',
    );
  });

  test('neither Esc nor «×» closes the deletion, and the result shows up', async ({
    account,
    api,
    shell,
    page,
  }) => {
    const answered = createGate();
    answerConfirmation(api);
    api.on('DELETE /api/me', async () => {
      await answered.opened;
      api.account = null;
      return { status: 202, json: { data: { status: 'deleting' }, message: DELETION_MESSAGE } };
    });
    await shell.goto(urls.view('recorrido'));
    const dialog = await deleteTheAccount(account);
    await expect.poll(() => api.callsTo('DELETE /api/me').length).toBe(1);
    await expect(dialog.getByRole('button', { name: 'Cerrar', exact: true })).toBeDisabled();
    for (let press = 0; press < 4; press += 1) await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    answered.open();
    await expect(dialog.getByRole('status')).toHaveText(DELETION_MESSAGE);
  });

  test('closing during the download cuts the request and saves no file', async ({
    account,
    api,
    shell,
    page,
  }) => {
    const answered = createGate();
    const downloads = watchDownloads(page);
    answerConfirmation(api);
    api.on('POST /api/me/export', async () => {
      await answered.opened;
      return { status: 200, contentType: 'application/json', body: EXPORT_FILE.text };
    });
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Descargar mis datos');
    await account.confirmWithPassword('Descargar mis datos', CURRENT);
    await expect.poll(() => api.callsTo('POST /api/me/export').length).toBe(1);
    const cut = page.waitForEvent('requestfailed', (request) =>
      request.url().endsWith('/api/me/export'),
    );
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await cut;
    answered.open();
    expect(downloads).toEqual([]);
  });
});

test.describe('a download that is not the data of the account', () => {
  test('saves nothing from a 200 with HTML and shows the failure', async ({
    account,
    api,
    shell,
    page,
  }) => {
    const downloads = watchDownloads(page);
    answerConfirmation(api);
    api.on('POST /api/me/export', () => ({
      status: 200,
      contentType: 'text/html',
      body: '<!DOCTYPE html><title>Portal de la red</title><p>Aceptá las condiciones</p>',
    }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Descargar mis datos');
    await account.confirmWithPassword('Descargar mis datos', CURRENT);
    await expect(dialog.getByRole('alert')).toHaveText(UNEXPECTED_FAILURE);
    expect(downloads).toEqual([]);
  });
});

test.describe('deleting the account with an expired session', () => {
  test('after signing in again, one more Enter asks for the box and deletes nothing', async ({
    access,
    account,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the session expired before the confirmation');
    api.reply('POST /api/auth/confirm-password', {
      status: 401,
      json: errorBody('unauthenticated'),
    });
    answerConfirmation(api);
    answerDeletion(api);
    await shell.goto(urls.view('recorrido'));
    const dialog = await deleteTheAccount(account);
    await access.field('Email').fill(STUDENT.email);
    await access.field('Contraseña').fill(CURRENT);
    await page.keyboard.press('Enter');
    await expect(dialog.getByLabel('Tu contraseña', { exact: true })).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(dialog.getByText('Marcá la casilla para confirmar.')).toBeVisible();
    expect(api.callsTo('DELETE /api/me')).toHaveLength(0);
  });
});
