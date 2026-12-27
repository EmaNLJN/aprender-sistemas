import { expect, test } from '../fixtures';
import { ADMIN, STUDENT, errorBody } from '../lib/api-contract';
import { ANA_ROW, OWN_ROW, adminError, pageOf } from '../lib/admin-contract';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';

test.describe('a student', () => {
  test.use({ sessionAccount: STUDENT });

  test('has no entry to the administration and asks nothing of /api/admin', async ({
    account,
    api,
    shell,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await account.open();
    await expect(account.dialog).toBeVisible();
    await expect(account.button('Administrar el taller')).toHaveCount(0);
    expect(api.calls.filter((call) => call.path.startsWith('/api/admin'))).toEqual([]);
  });
});

test.describe('an admin', () => {
  test.use({ sessionAccount: ADMIN });

  test.beforeEach(({ api }) => {
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, ANA_ROW]) }));
  });

  test('opens the administration on «Cuentas» at #administracion with one history entry', async ({
    account,
    admin,
    shell,
    page,
  }) => {
    await shell.goto(urls.view('biblioteca'));
    const historyBefore = await page.evaluate(() => history.length);
    await admin.open();
    await expect(account.dialog).toBeHidden();
    await expect(admin.title).toBeFocused();
    await expect(admin.button('Cuentas')).toHaveAttribute('aria-pressed', 'true');
    await expect(admin.row(/Ana Pérez/)).toBeVisible();
    await expect(page).toHaveURL('/#administracion');
    expect(await page.evaluate(() => history.length)).toBe(historyBefore + 1);
  });

  test('«Cerrar» goes back to the view it came from and focuses #main', async ({
    admin,
    shell,
    page,
  }) => {
    await shell.goto(urls.view('campana'));
    await admin.open();
    await admin.button('Cerrar').click();
    await expect(page).toHaveURL(urls.view('campana'));
    await expect(shell.heading('campana')).toBeVisible();
    await expect(shell.main).toBeFocused();
    await expect(admin.region).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('after entering by the link, «Cerrar» goes to #recorrido', async ({
    admin,
    shell,
    page,
  }) => {
    await shell.goto('/#administracion');
    await admin.button('Cerrar').click();
    await expect(page).toHaveURL(urls.view('recorrido'));
    await expect(shell.heading('recorrido')).toBeVisible();
  });

  test('explains a lost role, offers to reload and does not retry', async ({
    admin,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 403/, 'the 403 of a role that was lost');
    api.reply('PATCH /api/admin/users/12', { status: 403, json: adminError('forbidden') });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Deshabilitar a Ana Pérez').click();
    const dialog = admin.dialog('¿Deshabilitar la cuenta de Ana Pérez?');
    await dialog.getByRole('button', { name: 'Deshabilitar', exact: true }).click();
    const alert = dialog.getByRole('alert');
    await expect(alert).toContainText('No tenés permiso para hacer esto.');
    await expect(alert).toContainText(
      'Puede que tu cuenta ya no tenga el rol de admin. Recargá la página.',
    );
    await expect(dialog.getByRole('button', { name: 'Deshabilitar', exact: true })).toHaveCount(0);
    expect(api.callsTo('PATCH /api/admin/users/12')).toHaveLength(1);
    await markDocument(page);
    await Promise.all([
      page.waitForEvent('load'),
      alert.getByRole('button', { name: 'Recargar' }).click(),
    ]);
    expect(await documentWasReloaded(page)).toBe(true);
  });

  test('closes the confirmation on a 401, asks to sign in and stays where it was with the same account', async ({
    access,
    admin,
    api,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
    api.signInAccount = ADMIN;
    api.reply('PATCH /api/admin/users/12', { status: 401, json: errorBody('unauthenticated') });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Deshabilitar a Ana Pérez').click();
    await admin
      .dialog('¿Deshabilitar la cuenta de Ana Pérez?')
      .getByRole('button', { name: 'Deshabilitar', exact: true })
      .click();
    await expect(admin.dialog('¿Deshabilitar la cuenta de Ana Pérez?')).toBeHidden();
    await expect(admin.notice('No se hizo ningún cambio.')).toBeVisible();
    await access.signIn(ADMIN.email, PASSWORD);
    await expect(access.heading('Ingresá al taller')).toBeHidden();
    await expect(admin.title).toBeVisible();
    await expect(admin.button('Deshabilitar a Ana Pérez')).toBeFocused();
    expect(api.callsTo('PATCH /api/admin/users/12')).toHaveLength(1);
  });
});
