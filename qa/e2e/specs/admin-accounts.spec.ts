import type { ApiCall } from '../fixtures/api-double';
import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import {
  ANA_ROW,
  BETO_ROW,
  DELETION_MESSAGE,
  LEAVING_ROW,
  OWN_ROW,
  adminError,
  pageOf,
} from '../lib/admin-contract';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';
const ACCOUNTS = 'Cuentas del taller, por nombre';

function queryOf(call: ApiCall | undefined): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(call?.search ?? ''));
}

test.use({ sessionAccount: ADMIN });

test.describe('the list of accounts', () => {
  test('makes no request for ten typed letters and searches when the search is sent', async ({
    admin,
    api,
    shell,
    page,
  }) => {
    api.on('GET /api/admin/users', (call) => ({
      status: 200,
      json: pageOf(queryOf(call).q === undefined ? [OWN_ROW, ANA_ROW] : [BETO_ROW]),
    }));
    await page.clock.install();
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.table(ACCOUNTS)).toBeVisible();
    await admin.field('Buscar por nombre o email').pressSequentially('margaritas');
    await page.clock.fastForward(5_000);
    expect(api.callsTo('GET /api/admin/users')).toHaveLength(1);
    await admin.button('Buscar').click();
    await expect(admin.row(/Beto Gómez/)).toBeVisible();
    expect(api.callsTo('GET /api/admin/users')).toHaveLength(2);
    expect(queryOf(api.callsTo('GET /api/admin/users')[1])).toEqual({
      page: '1',
      perPage: '25',
      q: 'margaritas',
    });
  });

  test('offers nothing on the own account nor on one being deleted', async ({
    admin,
    api,
    shell,
  }) => {
    api.on('GET /api/admin/users', () => ({
      status: 200,
      json: pageOf([OWN_ROW, ANA_ROW, LEAVING_ROW]),
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.actions(/Ana Pérez/).getByRole('button')).toHaveCount(3);
    await expect(admin.row(/Olga Ruiz \(vos\)/)).toBeVisible();
    await expect(admin.row(/Carla Díaz/)).toBeVisible();
    await expect(admin.actions(/Olga Ruiz \(vos\)/).getByRole('button')).toHaveCount(0);
    await expect(admin.actions(/Carla Díaz/).getByRole('button')).toHaveCount(0);
  });
});

test.describe('the actions', () => {
  test.beforeEach(({ api }) => {
    api.on('GET /api/admin/users', () => ({
      status: 200,
      json: pageOf([OWN_ROW, ANA_ROW, BETO_ROW]),
    }));
  });

  test('asks for the password once on a 423 and repeats the change exactly once', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 423/, 'the 423 of the first sensitive action');
    api.reply('PATCH /api/admin/users/12', {
      status: 423,
      json: adminError('password_confirmation_required'),
    });
    api.on('PATCH /api/admin/users/12', () => ({
      status: 200,
      json: { data: { ...ANA_ROW, status: 'disabled' } },
    }));
    api.on('POST /api/auth/confirm-password', () => ({ status: 201, json: {} }));
    api.on('PATCH /api/admin/users/13', () => ({
      status: 200,
      json: { data: { ...BETO_ROW, role: 'student' } },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Deshabilitar a Ana Pérez').click();
    const disableDialog = admin.dialog('¿Deshabilitar la cuenta de Ana Pérez?');
    await expect(disableDialog).toContainText('Ana Pérez · ana@x.com');
    await disableDialog.getByRole('button', { name: 'Deshabilitar', exact: true }).click();
    await admin.confirmPassword(PASSWORD);
    await expect(admin.row(/Ana Pérez/)).toContainText('Deshabilitada');
    await expect(admin.button('Rehabilitar a Ana Pérez')).toBeFocused();
    await expect(admin.notice('La cuenta de Ana Pérez quedó deshabilitada.')).toBeVisible();
    const changes = api.callsTo('PATCH /api/admin/users/12');
    expect(changes).toHaveLength(2);
    expect(changes.map((call) => call.body)).toEqual([
      { status: 'disabled' },
      { status: 'disabled' },
    ]);
    expect(changes.every((call) => call.user === String(ADMIN.id))).toBe(true);
    const [confirmation] = api.callsTo('POST /api/auth/confirm-password');
    expect(confirmation?.body).toEqual({ password: PASSWORD });
    expect(confirmation?.user).toBe(String(ADMIN.id));

    await admin.button('Quitar admin a Beto Gómez').click();
    await admin
      .dialog('¿Quitarle el rol de admin a Beto Gómez?')
      .getByRole('button', { name: 'Quitar admin', exact: true })
      .click();
    await expect(admin.notice('Beto Gómez ya no es admin.')).toBeVisible();
    expect(api.callsTo('POST /api/auth/confirm-password')).toHaveLength(1);
  });

  test('says that the password is wrong and changes nothing, and cancelling changes nothing either', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 423/, 'the 423 of the action');
    pageIssues.expectIssue(/status of 422/, 'the 422 of a wrong password');
    api.on('PATCH /api/admin/users/12', () => ({
      status: 423,
      json: adminError('password_confirmation_required'),
    }));
    api.on('POST /api/auth/confirm-password', () => ({
      status: 422,
      json: { message: 'El email o la contraseña no son correctos.', code: 'auth_failed' },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Deshabilitar a Ana Pérez').click();
    await admin
      .dialog('¿Deshabilitar la cuenta de Ana Pérez?')
      .getByRole('button', { name: 'Deshabilitar', exact: true })
      .click();
    await admin.confirmPassword('otra frase que no es');
    const password = admin.dialog('Confirmá tu contraseña para seguir');
    await expect(password.getByLabel('Tu contraseña', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await expect(password).toContainText('La contraseña no es correcta.');
    await password.getByRole('button', { name: 'Cancelar' }).click();
    await expect(password).toBeHidden();
    await expect(admin.notice('No se hizo ningún cambio.')).toBeVisible();
    await expect(admin.button('Deshabilitar a Ana Pérez')).toBeFocused();
    expect(api.callsTo('PATCH /api/admin/users/12')).toHaveLength(1);
  });

  test('explains the last admin, keeps the row and asks for the page again', async ({
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'the 409 of the last admin');
    api.on('PATCH /api/admin/users/13', () => ({ status: 409, json: adminError('last_admin') }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Quitar admin a Beto Gómez').click();
    const dialog = admin.dialog('¿Quitarle el rol de admin a Beto Gómez?');
    await dialog.getByRole('button', { name: 'Quitar admin', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Tiene que quedar al menos un admin activo.',
    );
    await expect.poll(() => api.callsTo('GET /api/admin/users').length).toBe(2);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(admin.row(/Beto Gómez/)).toContainText('Admin');
    await expect(admin.button('Quitar admin a Beto Gómez')).toBeFocused();
  });

  test('deletes only after the box is checked, and the row stays in «Borrándose»', async ({
    admin,
    api,
    shell,
  }) => {
    api.on('DELETE /api/admin/users/12', () => ({
      status: 202,
      json: { data: { id: 12, status: 'deleting' }, message: DELETION_MESSAGE },
    }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Borrar la cuenta de Ana Pérez').click();
    const dialog = admin.dialog('¿Borrar la cuenta de Ana Pérez?');
    const confirm = dialog.getByRole('button', { name: 'Borrar la cuenta', exact: true });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }).check();
    await confirm.click();
    await expect(admin.row(/Ana Pérez/)).toContainText('Borrándose');
    await expect(admin.actions(/Ana Pérez/).getByRole('button')).toHaveCount(0);
    await expect(admin.notice(DELETION_MESSAGE)).toBeVisible();
    await expect(admin.region.getByRole('heading', { name: ACCOUNTS })).toBeFocused();
    expect(api.callsTo('DELETE /api/admin/users/12')[0]?.user).toBe(String(ADMIN.id));
  });

  test('waits for Retry-After before letting the action be sent again', async ({
    admin,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of the administration limit');
    await page.clock.install({ time: new Date('2026-10-05T12:00:00.000Z') });
    api.reply('PATCH /api/admin/users/12', {
      status: 429,
      headers: { 'Retry-After': '30' },
      json: adminError('too_many_requests'),
    });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Deshabilitar a Ana Pérez').click();
    const dialog = admin.dialog('¿Deshabilitar la cuenta de Ana Pérez?');
    await expect(dialog).toBeVisible();
    await page.clock.pauseAt(new Date('2026-10-05T13:00:00.000Z'));
    await dialog.getByRole('button', { name: 'Deshabilitar', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText(
      'Podés volver a intentar en 30 segundos.',
    );
    const again = dialog.getByRole('button', { name: 'Deshabilitar', exact: true });
    await expect(again).toBeDisabled();
    await page.clock.fastForward(29_000);
    await expect(again).toBeDisabled();
    await page.clock.fastForward(1_000);
    await expect(again).toBeEnabled();
  });
});
