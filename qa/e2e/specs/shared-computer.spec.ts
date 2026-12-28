import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { STUDENT } from '../lib/api-contract';
import { copySaved, readStoredCopy, watchCopySaved } from '../lib/content-copy';
import { urls } from '../lib/urls';

const MILESTONE = 'Un lugar para guardar cosas';
const CHOICE = `taller-v2-compartida:${STUDENT.id}`;
const SPACE = `taller-v2:${STUDENT.id}:`;
const WARNING =
  'Al activarla, borramos de este navegador lo que guardó tu cuenta, también lo que todavía no llegó al servidor, y la copia del contenido del taller.';
const BLOCKED =
  'Este navegador no deja guardar datos: el taller funciona como en una computadora compartida.';
const LEFT =
  'Listo: desde la próxima vez que abras el taller, tu progreso se guarda en este navegador.';

function spaceKeys(snapshot: Record<string, string>): string[] {
  return Object.keys(snapshot).filter((key) => key.startsWith(SPACE));
}

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let step = 0; step < 12; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.describe('the shared computer', () => {
  test('activating it clears the account space and the content copy at once (FR-062, SC-010)', async ({
    shell,
    project,
    account,
    storage,
    context,
    page,
  }) => {
    await watchCopySaved(context);
    await shell.goto(urls.view('proyecto'));
    expect(await copySaved(page)).toBe(true);
    await project.milestone(MILESTONE).click();
    await expect.poll(async () => spaceKeys(await storage.rawSnapshot()).length).toBeGreaterThan(0);
    await account.open();
    await account.sharedComputer().click();
    await expect(account.dialog.getByText(WARNING)).toBeFocused();
    await account.button('Activar y borrar').click();
    await expect(account.sharedComputer()).toBeChecked();
    const snapshot = await storage.rawSnapshot();
    expect(spaceKeys(snapshot)).toEqual([]);
    expect(snapshot[CHOICE]).toBe('1');
    expect(await readStoredCopy(page)).toBeNull();
  });

  test('«Cancelar» keeps everything and gives the focus back to the option', async ({
    shell,
    project,
    account,
    storage,
  }) => {
    await shell.goto(urls.view('proyecto'));
    await project.milestone(MILESTONE).click();
    await account.open();
    await account.sharedComputer().click();
    await account.button('Cancelar').click();
    await expect(account.sharedComputer()).not.toBeChecked();
    await expect(account.sharedComputer()).toBeFocused();
    const snapshot = await storage.rawSnapshot();
    expect(spaceKeys(snapshot).length).toBeGreaterThan(0);
    expect(snapshot[CHOICE]).toBeUndefined();
  });

  test('a reload after activating it writes no content copy again (F11d-1)', async ({
    shell,
    account,
    storage,
    context,
    page,
  }) => {
    await watchCopySaved(context);
    await shell.goto(urls.view('proyecto'));
    expect(await copySaved(page)).toBe(true);
    await account.open();
    await account.sharedComputer().click();
    await account.button('Activar y borrar').click();
    await expect(account.sharedComputer()).toBeChecked();
    await page.reload();
    expect(await copySaved(page)).toBe(false);
    expect(await readStoredCopy(page)).toBeNull();
    expect(spaceKeys(await storage.rawSnapshot())).toEqual([]);
    await account.open();
    await expect(account.sharedComputer()).toBeChecked();
  });

  test('a document that starts in shared mode writes no content copy (F11d-1)', async ({
    shell,
    account,
    storage,
    context,
    page,
  }) => {
    await storage.seedRaw({ [CHOICE]: '1' });
    await watchCopySaved(context);
    await shell.goto(urls.view('proyecto'));
    expect(await copySaved(page)).toBe(false);
    expect(await readStoredCopy(page)).toBeNull();
    await account.open();
    await expect(account.sharedComputer()).toBeChecked();
  });

  test('closing the tab leaves no progress keys (SC-010; SC-004 of D1)', async ({
    shell,
    project,
    account,
    context,
    page,
  }) => {
    await shell.goto(urls.view('proyecto'));
    await account.open();
    await account.sharedComputer().click();
    await account.button('Activar y borrar').click();
    await expect(account.sharedComputer()).toBeChecked();
    await account.button('Volver al taller').click();
    await project.milestone(MILESTONE).click();
    await expect(project.milestone(MILESTONE)).toBeChecked();
    const origin = new URL(page.url()).origin;
    await page.close();
    const state = await context.storageState();
    const names =
      state.origins
        .find((entry) => entry.origin === origin)
        ?.localStorage.map((item) => item.name) ?? [];
    expect(names.filter((name) => name.startsWith('taller-'))).toEqual([CHOICE]);
  });

  test('unchecking it saves the progress again from the next document', async ({
    shell,
    project,
    account,
    storage,
    page,
  }) => {
    await storage.seedRaw({ [CHOICE]: '1' });
    await shell.goto(urls.view('proyecto'));
    await account.open();
    await account.sharedComputer().click();
    await expect(account.dialog.getByRole('status')).toHaveText(LEFT);
    await expect(account.dialog.getByRole('status')).toBeFocused();
    expect((await storage.rawSnapshot())[CHOICE]).toBeUndefined();

    await page.reload();
    await project.milestone(MILESTONE).click();
    await expect
      .poll(async () => spaceKeys(await storage.rawSnapshot()))
      .toContain(`${SPACE}taller-learning-v1`);
    await account.open();
    await expect(account.sharedComputer()).not.toBeChecked();
  });

  test('a browser that blocks storage says the taller works as on a shared computer (FR-063)', async ({
    shell,
    account,
    storage,
  }) => {
    await storage.block();
    await shell.goto(urls.view('proyecto'));
    await account.open();
    await expect(account.dialog.getByText(BLOCKED)).toBeVisible();
    await expect(account.sharedComputer()).toHaveCount(0);
  });

  test.describe('at 320 px', () => {
    test.use({ viewport: { width: 320, height: 760 } });

    test('activates with the keyboard alone, without sideways scrolling', async ({
      shell,
      account,
      page,
    }) => {
      await shell.goto(urls.view('proyecto'));
      await shell.menuButton.focus();
      await page.keyboard.press('Enter');
      await account.entry.focus();
      await page.keyboard.press('Enter');
      await tabTo(page, account.sharedComputer());
      await page.keyboard.press('Space');
      await expect(account.dialog.getByText(WARNING)).toBeFocused();
      expect(
        await account.dialog.evaluate((element) => element.scrollWidth - element.clientWidth),
      ).toBeLessThanOrEqual(0);
      await page.keyboard.press('Tab');
      await expect(account.button('Activar y borrar')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(account.sharedComputer()).toBeChecked();
      await expect(account.sharedComputer()).toBeFocused();
      expect(
        await account.dialog.evaluate((element) => element.scrollWidth - element.clientWidth),
      ).toBeLessThanOrEqual(0);
    });
  });
});
