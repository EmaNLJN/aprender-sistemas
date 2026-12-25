import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { STUDENT, errorBody, type PublishedAccount } from '../lib/api-contract';
import { urls } from '../lib/urls';
import type { ShellPage } from '../pages/shell';

const MILESTONE = 'Un lugar para guardar cosas';
const SHARED_MODE = `taller-v2-compartida:${STUDENT.id}`;
const SPACE = `taller-v2:${STUDENT.id}:`;
const PASSWORD = 'una frase larga para el taller';
const BETO: PublishedAccount = { ...STUDENT, id: 52, name: 'Beto Sosa', email: 'beto@x.com' };
const EXPIRED = { status: 401, json: errorBody('unauthenticated') };

async function tabKeys(page: Page): Promise<string[]> {
  const keys = await page.evaluate(() => Object.keys(sessionStorage));
  return keys.filter((key) => key.startsWith(SPACE));
}

// The sign-in that a page asked for ends with Beto: the copy first, and only then the reload.
async function signInAsBetoAndLeave(page: Page, shell: ShellPage) {
  // Scoped: the strip offers «Ingresar» too.
  const access = page.getByRole('dialog', { name: 'Ingresá al taller' });
  await access.getByLabel('Email', { exact: true }).fill(BETO.email);
  await access.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await access.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(shell.accountChangedDialog).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    shell.accountChangedDialog
      .getByRole('button', { name: 'Descargar lo que no se envió' })
      .click(),
  ]);
  expect(download.suggestedFilename()).toContain('taller-cambios-sin-enviar');
  await Promise.all([
    page.waitForEvent('load'),
    shell.accountChangedDialog.getByRole('button', { name: 'Seguir' }).click(),
  ]);
  await expect(page.locator('#main > *').first()).toBeVisible();
  expect(await tabKeys(page)).toEqual([]);
}

test.describe('another account signs in where a page asked to sign in, with changes in memory', () => {
  test.beforeEach(async ({ api, shell, project, storage, pageIssues }) => {
    pageIssues.expectIssue(/status of 401/, 'the session expired');
    await storage.seedRaw({ [SHARED_MODE]: '1' });
    await shell.goto(urls.view('proyecto'));
    api.account = null;
    api.signInAccount = BETO;
    await project.milestone(MILESTONE).click();
    await expect(shell.syncParagraphs).toContainText('Tu sesión venció', { timeout: 10_000 });
  });

  test('from «Tu cuenta»', async ({ api, shell, account, page }) => {
    api.reply('POST /api/auth/confirm-password', EXPIRED);
    await account.open();
    await account.openAction('Descargar mis datos');
    await account.confirmWithPassword('Descargar mis datos', PASSWORD);

    await signInAsBetoAndLeave(page, shell);
  });

  test('from «Borrar mi progreso» in Método', async ({ api, shell, method, page }) => {
    api.reply('POST /api/auth/confirm-password', EXPIRED);
    await shell.openFromMenu('metodo');
    await method.resetEverything();

    await signInAsBetoAndLeave(page, shell);
  });
});

test('the same from «Ejecutar» in the lab, which is bundled apart', async ({
  api,
  shell,
  lab,
  storage,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the session expired');
  await storage.seedRaw({ [SHARED_MODE]: '1' });
  await page.goto(urls.exercise('rust-01', 'code'));
  await expect(lab.editor('rust')).toBeVisible();
  api.account = null;
  api.signInAccount = BETO;
  api.on('POST /api/runs', () => EXPIRED);
  await lab.writeDraft('rust', '// media hora de trabajo');
  await expect(shell.syncParagraphs).toContainText('Tu sesión venció', { timeout: 10_000 });
  await lab.runCode();

  await signInAsBetoAndLeave(page, shell);
});
