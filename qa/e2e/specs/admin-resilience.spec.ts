import { expect, test } from '../fixtures';
import { ADMIN, STUDENT, errorBody } from '../lib/api-contract';
import { ANA_ROW, BETO_ROW, OWN_ROW, invitation, pageOf } from '../lib/admin-contract';
import { closedGate } from '../lib/gate';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';
const ACCOUNTS = 'Cuentas del taller, por nombre';
const LONG_EMAIL = 'maria.de.los.angeles.fernandez.etcheverry@universidad.example';
const MAYBE_DONE =
  'Puede que se haya hecho igual: volvimos a pedir la lista para que veas cómo quedó.';

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, ANA_ROW]) }));
});

test('says that a deletion answered with a 504 may be done and asks for the list again', async ({
  admin,
  api,
  pageIssues,
  shell,
}) => {
  pageIssues.expectIssue(/status of 504/, 'the 504 of the gateway');
  api.on('DELETE /api/admin/users/12', () => {
    api.on('GET /api/admin/users', () => ({
      status: 200,
      json: pageOf([OWN_ROW, { ...ANA_ROW, status: 'deleting' }]),
    }));
    return { status: 504, body: '<html>504 Gateway Time-out</html>', contentType: 'text/html' };
  });
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Borrar la cuenta de Ana Pérez').click();
  const dialog = admin.dialog('¿Borrar la cuenta de Ana Pérez?');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Borrar la cuenta', exact: true }).click();
  await expect(admin.region).toContainText(MAYBE_DONE);
  await expect(admin.row(/Ana Pérez/)).toContainText('Borrándose');
  expect(api.callsTo('GET /api/admin/users')).toHaveLength(2);
});

test('shows no account to a student who signs in over the expired session of an admin', async ({
  access,
  admin,
  api,
  pageIssues,
  shell,
  page,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
  api.signInAccount = STUDENT;
  api.reply('PATCH /api/admin/users/12', { status: 401, json: errorBody('unauthenticated') });
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Deshabilitar a Ana Pérez').click();
  await admin
    .dialog('¿Deshabilitar la cuenta de Ana Pérez?')
    .getByRole('button', { name: 'Deshabilitar', exact: true })
    .click();
  await expect(access.field('Email')).toBeVisible();
  await expect(admin.table(ACCOUNTS)).toBeVisible();
  // A 204 answers the reload without a new document, so what the old one draws can be observed.
  const reloadRequested = closedGate();
  await page.route(
    (url) => url.pathname === '/',
    async (route) => {
      await route.fulfill({ status: 204 });
      reloadRequested.open();
    },
  );
  const callsBefore = api.calls.length;
  await access.signIn(STUDENT.email, PASSWORD);
  await reloadRequested.opened;
  await expect(admin.table(ACCOUNTS)).toHaveCount(0);
  const after = api.calls.slice(callsBefore).filter((call) => call.path.startsWith('/api/admin'));
  expect(after).toEqual([]);
});

for (const width of [320, 390, 1280]) {
  test(`fits a long email in the title of the dialogs at ${width} px`, async ({
    admin,
    api,
    shell,
    page,
  }) => {
    api.on('GET /api/admin/invitations', () => ({
      status: 200,
      json: pageOf([invitation({ id: 8, email: LONG_EMAIL })]),
    }));
    await page.setViewportSize({ width, height: 800 });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.openSection('Invitaciones');
    for (const [button, title] of [
      ['Reenviar', `¿Generar un enlace nuevo para ${LONG_EMAIL}?`],
      ['Revocar', `¿Revocar la invitación de ${LONG_EMAIL}?`],
    ] as const) {
      await admin.button(`${button} la invitación de ${LONG_EMAIL}`).click();
      const dialog = admin.dialog(title);
      await expect(dialog).toBeVisible();
      for (const box of [dialog, dialog.getByRole('heading', { name: title })]) {
        expect(await box.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true,
        );
      }
      await dialog.getByRole('button', { name: 'Cancelar' }).click();
      await expect(dialog).toBeHidden();
    }
  });
}

test('puts the focus on the title of the table when paging reaches an end', async ({
  admin,
  api,
  shell,
  page,
}) => {
  api.on('GET /api/admin/users', (call) => {
    const second = new URLSearchParams(call.search).get('page') === '2';
    return {
      status: 200,
      json: second ? pageOf([BETO_ROW], 2, 2, 26) : pageOf([ANA_ROW], 1, 2, 26),
    };
  });
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  const title = admin.region.getByRole('heading', { name: ACCOUNTS });
  for (const [button, row] of [
    ['Siguiente', /Beto Gómez/],
    ['Anterior', /Ana Pérez/],
  ] as const) {
    await admin.button(button).focus();
    await page.keyboard.press('Enter');
    await expect(admin.row(row)).toBeVisible();
    await expect(admin.button(button)).toBeDisabled();
    await expect(title).toBeFocused();
  }
});
