import { expect, test } from '../fixtures';
import { ADMIN, STUDENT, errorBody } from '../lib/api-contract';
import { ANA_ROW, BETO_ROW, OWN_ROW, adminError, invitation, pageOf } from '../lib/admin-contract';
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

test.describe('the session expires over the administration', () => {
  test.beforeEach(({ api, pageIssues }) => {
    api.signInAccount = ADMIN;
    pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
  });

  test('holding Esc on the sign-in keeps the administration and what was typed', async ({
    access,
    admin,
    api,
    shell,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    api.on('GET /api/admin/invitations', () => ({ status: 200, json: pageOf([]) }));
    api.reply('POST /api/admin/invitations', { status: 401, json: errorBody('unauthenticated') });
    await admin.invite(['lucia@x.com']);
    await expect(access.field('Email')).toBeFocused();
    for (let press = 0; press < 15; press += 1) await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
    await access.signIn(ADMIN.email, PASSWORD);
    await expect(access.field('Contraseña')).toHaveCount(0);
    await expect(admin.inviteForm().getByLabel('Emails', { exact: true })).toHaveValue(
      'lucia@x.com',
    );
  });

  test('an Esc on the sign-in does not reach the confirmation behind it', async ({
    access,
    admin,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'the refusal to leave the workshop without an admin');
    const listAnswers = closedGate();
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, BETO_ROW]) }));
    api.on('PATCH /api/admin/users/13', () => {
      api.on('GET /api/admin/users', async () => {
        await listAnswers.opened;
        return { status: 401, json: errorBody('unauthenticated') };
      });
      return { status: 409, json: adminError('last_admin') };
    });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.button('Quitar admin a Beto Gómez').click();
    const dialog = page.locator('dialog.admin-action');
    await dialog.getByRole('button', { name: 'Quitar admin', exact: true }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    listAnswers.open();
    await expect(access.field('Email')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(access.field('Email')).toBeVisible();
    await expect(dialog).toHaveCount(1);
  });

  test('signing in again asks for the list once more and keeps the focus on it', async ({
    access,
    admin,
    api,
    shell,
    page,
  }) => {
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([ANA_ROW], 1, 3, 60) }));
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await expect(admin.row(/Ana Pérez/)).toBeVisible();
    api.reply('GET /api/admin/users', { status: 401, json: errorBody('unauthenticated') });
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([BETO_ROW], 2, 3, 60) }));
    await admin.button('Siguiente').focus();
    await page.keyboard.press('Enter');
    await access.signIn(ADMIN.email, PASSWORD);
    await expect(admin.row(/Beto Gómez/)).toBeVisible();
    await expect(admin.region.getByRole('heading', { name: ACCOUNTS })).toBeFocused();
  });
});

test('the table stays in its place while the list loads again', async ({ admin, api, shell }) => {
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await expect(admin.row(/Ana Pérez/)).toBeVisible();
  const settled = await admin.table(ACCOUNTS).boundingBox();
  const answer = closedGate();
  api.on('GET /api/admin/users', async () => {
    await answer.opened;
    return { status: 200, json: pageOf([OWN_ROW, ANA_ROW]) };
  });
  await admin.button('Buscar').click();
  await expect(admin.region.getByText('Cargando las cuentas…')).toBeVisible();
  expect((await admin.table(ACCOUNTS).boundingBox())?.y).toBe(settled?.y);
  answer.open();
  await expect(admin.region.getByText('Cargando las cuentas…')).toBeHidden();
  expect((await admin.table(ACCOUNTS).boundingBox())?.y).toBe(settled?.y);
});
