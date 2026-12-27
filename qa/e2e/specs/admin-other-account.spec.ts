import { expect, test } from '../fixtures';
import { ANA_ROW, OWN_ROW, pageOf } from '../lib/admin-contract';
import { ADMIN, STUDENT, errorBody } from '../lib/api-contract';
import { E2E_PASSWORD } from '../lib/method-files';
import { urls } from '../lib/urls';

const EXPIRED = { status: 401, json: errorBody('unauthenticated') };
const SHARED_MODE = `taller-v2-compartida:${ADMIN.id}`;
const BETO = { ...STUDENT, id: 52, name: 'Beto Sosa', email: 'beto@x.com' };

test.use({ sessionAccount: ADMIN });

test('another account signs in from the administration and the changes in memory are offered first', async ({
  admin,
  api,
  shell,
  project,
  storage,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the session expired');
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, ANA_ROW]) }));
  api.reply('PATCH /api/admin/users/12', EXPIRED);
  await storage.seedRaw({ [SHARED_MODE]: '1' });
  await shell.goto(urls.view('proyecto'));
  api.account = null;
  api.signInAccount = BETO;
  await project.milestone('Un lugar para guardar cosas').click();
  await expect(shell.syncParagraphs).toContainText('Tu sesión venció', { timeout: 10_000 });
  await admin.open();
  await admin.button('Deshabilitar a Ana Pérez').click();
  await admin
    .dialog('¿Deshabilitar la cuenta de Ana Pérez?')
    .getByRole('button', { name: 'Deshabilitar', exact: true })
    .click();

  const access = page.getByRole('dialog', { name: 'Ingresá al taller' });
  await access.getByLabel('Email', { exact: true }).fill(BETO.email);
  await access.getByLabel('Contraseña', { exact: true }).fill(E2E_PASSWORD);
  await access.getByRole('button', { name: 'Ingresar', exact: true }).click();

  const downloaded = page.waitForEvent('download');
  await shell.accountChangedDialog
    .getByRole('button', { name: 'Descargar lo que no se envió' })
    .click();
  expect((await downloaded).suggestedFilename()).toContain('taller-cambios-sin-enviar');
  const reloaded = page.waitForEvent('load');
  await shell.accountChangedDialog.getByRole('button', { name: 'Seguir' }).click();
  await reloaded;
  await expect(shell.heading('recorrido')).toBeVisible();
});
