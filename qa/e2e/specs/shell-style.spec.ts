import { expect, test } from '../fixtures';
import { urls } from '../lib/urls';

const HEIGHT = 900;

test.describe('the shell in print', () => {
  test('hides the sidebar, the top bar, the footer and the toast, and gives the page the whole sheet', async ({
    shell,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await page.emulateMedia({ media: 'print' });

    await expect(shell.sidebar).toBeHidden();
    await expect(shell.topBar).toBeHidden();
    await expect(shell.footer).toBeHidden();
    await expect(shell.toast).toBeHidden();
    await expect(shell.main).toHaveCSS('padding-top', '0px');
    await expect(shell.main).toHaveCSS('max-width', 'none');
  });
});

test.describe('the shell from 1 550 px', () => {
  test('leaves 60 px above the page, and 44 px below that width', async ({ shell, page }) => {
    await page.setViewportSize({ width: 1600, height: HEIGHT });
    await shell.goto(urls.view('recorrido'));
    await expect(shell.main).toHaveCSS('padding-top', '60px');

    await page.setViewportSize({ width: 1280, height: HEIGHT });
    await expect(shell.main).toHaveCSS('padding-top', '44px');
  });
});

test.describe('the shell at 1 150 px and below', () => {
  test('narrows the sidebar and gives the top bar and the footer 32 px sides', async ({
    shell,
    page,
  }) => {
    await page.setViewportSize({ width: 981, height: HEIGHT });
    await shell.goto(urls.view('recorrido'));

    await expect(shell.sidebar).toHaveCSS('padding-left', '18px');
    await expect(shell.topBar).toHaveCSS('padding-left', '32px');
    await expect(shell.footer).toHaveCSS('padding-left', '32px');
  });
});

test.describe('the shell at 590 px', () => {
  test('makes the top bar 61 px high and stacks the two lines of the footer', async ({
    shell,
    page,
  }) => {
    await page.setViewportSize({ width: 590, height: HEIGHT });
    await shell.goto(urls.view('recorrido'));

    await expect(shell.topBar).toHaveCSS('height', '61px');
    await expect(shell.footer).toHaveCSS('flex-direction', 'column');
  });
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

test.describe('the brand mark', () => {
  test('takes the accent of each language', async ({ shell }) => {
    await shell.goto(urls.view('recorrido'));
    await expect(shell.brandMark).toHaveCSS('color', 'rgb(172, 72, 41)');

    await shell.switchLanguage('go');
    await expect(shell.brandMark).toHaveCSS('color', 'rgb(34, 98, 107)');
  });
});
