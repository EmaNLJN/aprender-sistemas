import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import {
  DELETION_MESSAGE,
  answerConfirmation,
  answerDeletion,
  answerExport,
  reloadThrough,
} from '../lib/account-contract';
import { STUDENT } from '../lib/api-contract';
import { urls } from '../lib/urls';

const CURRENT = 'una frase larga para el taller';
const NEW_PASSWORD = 'otra frase larga para cambiar';
const ACTIONS = ['Cambiar la contraseña', 'Descargar mis datos', 'Borrar mi cuenta'] as const;

function leftoversOf(page: Page): Promise<string> {
  return page.evaluate(() =>
    [
      ...Object.keys(localStorage).map((key) => `${key}=${localStorage.getItem(key) ?? ''}`),
      ...Object.keys(sessionStorage).map((key) => `${key}=${sessionStorage.getItem(key) ?? ''}`),
      document.cookie,
      location.href,
    ].join('\n'),
  );
}

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let step = 0; step < 12; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.describe('nothing secret is left behind by the account actions', () => {
  test('after changing the password, downloading the data and deleting the account', async ({
    account,
    api,
    shell,
    page,
  }) => {
    const consoleTexts: string[] = [];
    page.on('console', (message) => consoleTexts.push(message.text()));
    api.on('PUT /api/me/password', () => ({ status: 200, json: { data: STUDENT } }));
    answerConfirmation(api);
    answerExport(api);
    answerDeletion(api);
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const change = await account.openAction('Cambiar la contraseña');
    await account.changePassword(CURRENT, NEW_PASSWORD);
    await change.getByRole('button', { name: 'Listo', exact: true }).click();
    const data = await account.openAction('Descargar mis datos');
    const downloading = page.waitForEvent('download');
    await account.confirmWithPassword('Descargar mis datos', NEW_PASSWORD);
    await downloading;
    await data.getByRole('button', { name: 'Volver', exact: true }).click();
    const deletion = await account.openAction('Borrar mi cuenta');
    await account.confirmWithPassword('Borrar mi cuenta', NEW_PASSWORD);
    await expect(deletion.getByRole('status')).toHaveText(DELETION_MESSAGE);
    const beforeReload = await leftoversOf(page);
    await reloadThrough(page, () =>
      deletion.getByRole('button', { name: 'Entendido', exact: true }).click(),
    );
    const afterReload = await leftoversOf(page);
    const cdp = await page.context().newCDPSession(page);
    const { entries } = await cdp.send('Page.getNavigationHistory');
    const history = entries.map((entry) => entry.url).join('\n');
    expect(history).toContain(page.url());
    for (const secret of [CURRENT, NEW_PASSWORD]) {
      expect(beforeReload).not.toContain(secret);
      expect(afterReload).not.toContain(secret);
      expect(consoleTexts.join('\n')).not.toContain(secret);
      expect(history).not.toContain(secret);
    }
  });
});

test.describe('the keyboard alone', () => {
  test('changes the password and goes back to «Tu cuenta»', async ({
    account,
    api,
    shell,
    page,
  }) => {
    api.on('PUT /api/me/password', () => ({ status: 200, json: { data: STUDENT } }));
    await shell.goto(urls.view('recorrido'));
    await account.entry.focus();
    await page.keyboard.press('Enter');
    await expect(account.dialog).toBeVisible();
    const opener = account.button('Cambiar la contraseña');
    await tabTo(page, opener);
    await page.keyboard.press('Enter');
    const dialog = account.actionDialog('Cambiar la contraseña');
    await expect(dialog.getByLabel('Contraseña actual', { exact: true })).toBeFocused();
    await page.keyboard.type(CURRENT);
    await tabTo(page, dialog.getByLabel('Contraseña nueva', { exact: true }));
    await page.keyboard.type(NEW_PASSWORD);
    await tabTo(page, dialog.getByLabel('Repetí la contraseña nueva', { exact: true }));
    await page.keyboard.type(NEW_PASSWORD);
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('status')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

for (const width of [320, 390]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 760 } });

    test('each action takes the whole screen, without sideways scrolling and with fields of 16 px', async ({
      account,
      shell,
      page,
    }) => {
      await shell.goto(urls.view('recorrido'));
      await account.open();
      for (const action of ACTIONS) {
        const dialog = await account.openAction(action);
        const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
        expect((await dialog.boundingBox())?.width).toBe(viewportWidth);
        expect(
          await dialog.evaluate((element) => element.scrollWidth - element.clientWidth),
        ).toBeLessThanOrEqual(0);
        const fontSize = await dialog
          .locator('input')
          .first()
          .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
        expect(fontSize).toBeGreaterThanOrEqual(16);
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
      }
    });
  });
}

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the buttons of the actions have no transition', async ({ account, shell }) => {
    await shell.goto(urls.view('recorrido'));
    await account.open();
    const dialog = await account.openAction('Borrar mi cuenta');
    const transition = await dialog
      .getByRole('button', { name: 'Borrar mi cuenta', exact: true })
      .evaluate((element) => getComputedStyle(element).transitionProperty);
    expect(transition).toBe('none');
  });
});
