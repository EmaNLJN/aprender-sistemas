import { readFile } from 'node:fs/promises';
import { expect, test } from '../fixtures';
import {
  ACCOUNT_MESSAGES,
  DELETION_MESSAGE,
  DELETION_NOT_RESET,
  EXPORT_FILE,
  accountError,
  answerConfirmation,
  answerDeletion,
  answerExport,
  reloadThrough,
} from '../lib/account-contract';
import { ADMIN, STUDENT, errorBody } from '../lib/api-contract';
import { copySaved, readStoredCopy, watchCopySaved } from '../lib/content-copy';
import { isSession } from '../lib/content-portions';
import { V1_LEFT, frozenProgress } from '../lib/curriculum';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';

test.describe('downloading the data of the account', () => {
  test('saves the file of the server with its name and its bytes, and keeps no copy in the browser', async ({
    account,
    api,
    shell,
    page,
  }) => {
    answerConfirmation(api);
    answerExport(api);
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Descargar mis datos');
    const downloading = page.waitForEvent('download');
    await account.confirmWithPassword('Descargar mis datos', PASSWORD);
    const download = await downloading;
    expect(download.suggestedFilename()).toBe(EXPORT_FILE.name);
    expect(await readFile(await download.path())).toEqual(Buffer.from(EXPORT_FILE.text, 'utf8'));
    await expect(dialog.getByRole('status')).toHaveText(`Listo: se descargó ${EXPORT_FILE.name}.`);
    const modifying = api.calls.filter((call) => call.method !== 'GET');
    expect(modifying.map((call) => call.path)).toEqual([
      '/api/auth/confirm-password',
      '/api/me/export',
    ]);
    expect(modifying[0]?.body).toEqual({ password: PASSWORD });
    expect(modifying.map((call) => call.user)).toEqual([String(STUDENT.id), String(STUDENT.id)]);
    const stored = await page.evaluate(() =>
      [...Object.values(localStorage), ...Object.values(sessionStorage)].join('\n'),
    );
    expect(stored).not.toContain('taller-export-2');
  });

  test('says in hours and minutes when the downloads of the day ran out', async ({
    account,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of the fourth download of the day');
    answerConfirmation(api);
    api.on('POST /api/me/export', () => ({
      status: 429,
      headers: { 'Retry-After': '30000' },
      json: errorBody('too_many_requests'),
    }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Descargar mis datos');
    await account.confirmWithPassword('Descargar mis datos', PASSWORD);
    await expect(dialog.getByRole('alert')).toContainText(
      'Podés volver a intentar en 8 horas y 20 minutos.',
    );
    await expect(
      dialog.getByRole('button', { name: 'Descargar mis datos', exact: true }),
    ).toBeDisabled();
  });

  test('asks for the password again when the confirmation expired before the export', async ({
    account,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 423/, 'the 423 of an expired confirmation');
    answerConfirmation(api);
    api.reply('POST /api/me/export', {
      status: 423,
      json: accountError('password_confirmation_required'),
    });
    answerExport(api);
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Descargar mis datos');
    await account.confirmWithPassword('Descargar mis datos', PASSWORD);
    const field = dialog.getByLabel('Tu contraseña', { exact: true });
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog.getByText(ACCOUNT_MESSAGES.password_confirmation_required)).toBeVisible();
  });
});

test.describe('deleting the account', () => {
  test('deletes with X-Taller-User, shows the message of the server and reloads, keeping nothing of the account and the v1 keys intact', async ({
    access,
    account,
    api,
    shell,
    storage,
    page,
  }) => {
    await storage.seed(frozenProgress);
    await storage.seedRaw(V1_LEFT);
    answerConfirmation(api);
    answerDeletion(api);
    await shell.goto(urls.view('recorrido'));
    expect(Object.keys(await storage.rawSnapshot())).toContain(
      storage.spaceKey('taller-learning-v1'),
    );
    await account.open();
    const dialog = await account.openAction('Borrar mi cuenta');
    await expect(dialog).toContainText(DELETION_NOT_RESET);
    await account.confirmWithPassword('Borrar mi cuenta', PASSWORD);
    await expect(dialog.getByRole('status')).toHaveText(DELETION_MESSAGE);
    const [call] = api.callsTo('DELETE /api/me');
    expect(call?.user).toBe(String(STUDENT.id));
    expect(call?.xsrf).toBe(api.xsrfValue());
    await reloadThrough(page, () =>
      dialog.getByRole('button', { name: 'Entendido', exact: true }).click(),
    );
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    expect(await storage.rawSnapshot()).toEqual(V1_LEFT);
  });

  test('leaves no copy of the content, and without the server the workshop does not open with it', async ({
    account,
    api,
    context,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the session request after deleting the account');
    answerConfirmation(api);
    answerDeletion(api);
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    expect(await readStoredCopy(page)).not.toBeNull();
    await page.route(isSession, (route) => route.abort());
    await account.open();
    const dialog = await account.openAction('Borrar mi cuenta');
    await account.confirmWithPassword('Borrar mi cuenta', PASSWORD);
    await expect(dialog.getByRole('status')).toHaveText(DELETION_MESSAGE);
    await expect.poll(() => readStoredCopy(page)).toBeNull();
    await reloadThrough(page, () =>
      dialog.getByRole('button', { name: 'Entendido', exact: true }).click(),
    );
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
    expect(await readStoredCopy(page)).toBeNull();
  });

  test.describe('as the only admin', () => {
    test.use({ sessionAccount: ADMIN });

    test('keeps the session and says why', async ({ account, api, pageIssues, shell, page }) => {
      pageIssues.expectIssue(/status of 409/, 'the 409 last_admin of the deletion');
      answerConfirmation(api);
      api.on('DELETE /api/me', () => ({ status: 409, json: accountError('last_admin') }));
      await shell.goto(urls.view('recorrido'));
      await account.open();
      const dialog = await account.openAction('Borrar mi cuenta');
      await account.confirmWithPassword('Borrar mi cuenta', PASSWORD);
      await expect(dialog.getByRole('alert')).toHaveText(ACCOUNT_MESSAGES.last_admin);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(account.dialog).toContainText(`${ADMIN.name} · ${ADMIN.email}`);
    });
  });
});
