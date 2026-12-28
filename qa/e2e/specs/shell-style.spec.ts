import { expect, test } from '../fixtures';
import { urls, type View } from '../lib/urls';

const HEIGHT = 900;
const VIEWS: View[] = [
  'recorrido',
  'laboratorio',
  'campana',
  'sistemas',
  'atlas',
  'biblioteca',
  'proyecto',
  'metodo',
];

test.describe('the shell in print', () => {
  test('hides the top bar, the footer and the toast', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));
    await page.emulateMedia({ media: 'print' });

    await expect(shell.topBar).toBeHidden();
    await expect(shell.footer).toBeHidden();
    await expect(shell.toast).toBeHidden();
  });
});

test.describe('the menu of the small screens', () => {
  for (const width of [390, 1099]) {
    test(`at ${width} px it waits behind its button, takes you to a view and closes`, async ({
      shell,
      page,
    }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await shell.goto(urls.view('recorrido'));
      await expect(shell.menu).toBeHidden();

      await shell.menuButton.click();
      await expect(shell.menu).toBeVisible();
      await shell.openFromMenu('atlas');

      await expect(shell.heading('atlas')).toBeVisible();
      await expect(shell.menu).toBeHidden();
    });
  }

  test('Escape closes it and gives the focus back to its button', async ({ shell, page }) => {
    await page.setViewportSize({ width: 390, height: HEIGHT });
    await shell.goto(urls.view('recorrido'));
    await shell.menuButton.click();
    await shell.menuLink('sistemas').focus();

    await page.keyboard.press('Escape');

    await expect(shell.menu).toBeHidden();
    await expect(shell.menuButton).toBeFocused();
  });

  test('from 1100 px the menu is always there and the button is not', async ({ shell, page }) => {
    await page.setViewportSize({ width: 1100, height: HEIGHT });
    await shell.goto(urls.view('recorrido'));

    await expect(shell.menu).toBeVisible();
    await expect(shell.menuButton).toBeHidden();
  });
});

test.describe('the width of the pages', () => {
  for (const view of VIEWS) {
    test(`#${view} never scrolls sideways`, async ({ shell, page }) => {
      for (const width of [360, 700, 1100]) {
        await page.setViewportSize({ width, height: HEIGHT });
        await shell.goto(urls.view(view));
        await expect(shell.heading(view)).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `at ${width} px`).toBe(0);
      }
    });
  }
});

test.describe('the skip link', () => {
  test('waits above the page and comes down when it has the focus', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));
    await expect(shell.skipLink).toHaveCSS('top', '-100px');

    await page.keyboard.press('Tab');
    await expect(shell.skipLink).toBeFocused();
    await expect(shell.skipLink).toHaveCSS('top', '10px');
  });
});

test.describe('the toast', () => {
  test.use({ reducedMotion: 'reduce' });

  test('stays transparent until switching the language shows it', async ({ shell }) => {
    await shell.goto(urls.view('recorrido'));
    await expect(shell.toast).toHaveCSS('opacity', '0');

    await shell.switchLanguage('go');
    await expect(shell.toast).toHaveCSS('opacity', '1');
  });
});

test.describe('the accent', () => {
  test('changes with the language', async ({ shell, page }) => {
    const accent = () =>
      page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--color-accent'));
    await shell.goto(urls.view('recorrido'));
    const rust = await accent();

    await shell.switchLanguage('go');
    await expect(shell.body).toHaveAttribute('data-language', 'go');

    expect(await accent()).not.toBe(rust);
  });
});

test.describe('the typefaces', () => {
  test('come from the web itself', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));

    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family.replaceAll('"', ''));
    });
    expect(loaded).toContain('Urbanist Variable');
  });
});
