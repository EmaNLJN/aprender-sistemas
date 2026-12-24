import { expect, test } from '../fixtures';
import { CONFIRMED_MISMATCH, answerExport } from '../lib/account-contract';
import { MESSAGES, STUDENT, errorBody } from '../lib/api-contract';
import { urls } from '../lib/urls';

const CURRENT = 'una frase larga para el taller';
const NEW_PASSWORD = 'otra frase larga para cambiar';
const CHANGED = 'Tu contraseña cambió. Cerramos tus otras sesiones; esta sigue abierta.';

test.describe('changing the password from «Tu cuenta»', () => {
  test('sends the three fields with X-Taller-User and the CSRF token, and this session goes on', async ({
    account,
    api,
    shell,
    page,
  }) => {
    // Like the real API, which regenerates the session, and its CSRF token, on both routes.
    api.on('PUT /api/me/password', async () => {
      await api.rotateXsrf();
      return { status: 200, json: { data: STUDENT } };
    });
    api.on('POST /api/auth/confirm-password', async () => {
      await api.rotateXsrf();
      return { status: 201, json: {} };
    });
    answerExport(api);
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await expect(dialog.getByLabel('Contraseña actual', { exact: true })).toBeFocused();
    const tokenBefore = api.xsrfValue();
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await expect(dialog.getByRole('status')).toHaveText(CHANGED);
    const tokenAfter = api.xsrfValue();
    const [call] = api.callsTo('PUT /api/me/password');
    expect(call?.user).toBe(String(STUDENT.id));
    expect(call?.xsrf).toBe(tokenBefore);
    expect(call?.body).toEqual({
      current_password: CURRENT,
      password: NEW_PASSWORD,
      password_confirmation: NEW_PASSWORD,
    });
    await dialog.getByRole('button', { name: 'Listo', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(account.dialog).toBeVisible();
    await account.openAction('Descargar mis datos');
    const downloading = page.waitForEvent('download');
    await account.confirmWithPassword('Descargar mis datos', NEW_PASSWORD);
    await downloading;
    expect(api.callsTo('POST /api/auth/confirm-password')[0]?.xsrf).toBe(tokenAfter);
  });

  test('marks the current password with its own text, never with the one about the email', async ({
    account,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 422/, 'the 422 auth_failed of the password change');
    api.on('PUT /api/me/password', () => ({ status: 422, json: errorBody('auth_failed') }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await account.changePassword('una contraseña que no es', NEW_PASSWORD);
    const current = dialog.getByLabel('Contraseña actual', { exact: true });
    await expect(current).toHaveAttribute('aria-invalid', 'true');
    await expect(current).toBeFocused();
    await expect(dialog.getByText('La contraseña actual no es correcta.')).toBeVisible();
    await expect(dialog.getByText(MESSAGES.auth_failed)).toHaveCount(0);
  });

  test('puts on the new password the confirmation that the server refuses', async ({
    account,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 422/, 'the 422 validation_failed of the password change');
    api.on('PUT /api/me/password', () => ({
      status: 422,
      json: errorBody('validation_failed', { password: [CONFIRMED_MISMATCH] }),
    }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await expect(dialog.getByLabel('Contraseña nueva', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await expect(dialog.getByText(CONFIRMED_MISMATCH)).toBeVisible();
  });

  test('signs in again after a 401, and the dialog keeps what was typed', async ({
    access,
    account,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of the password change');
    api.reply('PUT /api/me/password', { status: 401, json: errorBody('unauthenticated') });
    api.on('PUT /api/me/password', () => ({ status: 200, json: { data: STUDENT } }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await access.signIn(STUDENT.email, CURRENT);
    await expect(access.heading('Ingresá al taller')).toBeHidden();
    await expect(dialog.getByLabel('Contraseña actual', { exact: true })).toHaveValue(CURRENT);
    await dialog.getByRole('button', { name: 'Cambiar la contraseña', exact: true }).click();
    await expect(dialog.getByRole('status')).toHaveText(CHANGED);
    expect(api.callsTo('PUT /api/me/password')).toHaveLength(2);
    expect(api.callsTo('POST /api/auth/login')).toHaveLength(1);
  });

  test('waits for Retry-After before letting the button send again', async ({
    account,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of the password change');
    await page.clock.install();
    api.on('PUT /api/me/password', () => ({
      status: 429,
      headers: { 'Retry-After': '60' },
      json: errorBody('too_many_requests'),
    }));
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await expect(dialog.getByRole('alert')).toContainText('Podés volver a intentar en 1 minuto.');
    const send = dialog.getByRole('button', { name: 'Cambiar la contraseña', exact: true });
    await expect(send).toBeDisabled();
    await page.clock.fastForward(50_000);
    await expect(send).toBeDisabled();
    await page.clock.fastForward(10_000);
    await expect(send).toBeEnabled();
  });

  test('Esc closes the action and goes back to «Tu cuenta», with the focus on its button', async ({
    account,
    shell,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Cambiar la contraseña');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(account.dialog).toBeVisible();
    await expect(account.button('Cambiar la contraseña')).toBeFocused();
  });
});
