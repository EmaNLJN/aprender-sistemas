import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { urls } from '../lib/urls';

const GO_WORLD = 'go-world-1';
const GO_WORLD_TITLE = 'La estación del rover';

async function scrollPosition(page: Page): Promise<number> {
  return page.evaluate(() => window.scrollY);
}

test.describe('a hash navigation', () => {
  test('scrolls to the top at once and leaves the focus on #main', async ({ shell, page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await shell.goto(urls.view('recorrido'));
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
    );
    expect(await scrollPosition(page)).toBeGreaterThan(0);

    // A click of the mouse may scroll to reach the link, which would hide a missing scroll.
    await shell.menuLink('metodo').dispatchEvent('click');

    await expect(shell.heading('metodo')).toBeVisible();
    await expect(shell.main).toBeFocused();
    expect(await scrollPosition(page)).toBe(0);
  });

  test('Back and Forward show the view of each entry', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));
    await shell.openFromMenu('biblioteca');
    await expect(shell.heading('biblioteca')).toBeVisible();
    await shell.openFromMenu('proyecto');
    await expect(shell.heading('proyecto')).toBeVisible();

    await page.goBack();
    await expect(shell.heading('biblioteca')).toBeVisible();
    await expect(shell.menuLink('biblioteca')).toHaveAttribute('aria-current', 'page');

    await page.goForward();
    await expect(shell.heading('proyecto')).toBeVisible();
    await expect(shell.menuLink('proyecto')).toHaveAttribute('aria-current', 'page');
  });

  test('Back to an address with a query reads that query again', async ({
    shell,
    campaign,
    page,
  }) => {
    await shell.goto(urls.world(GO_WORLD));
    await expect(campaign.world(GO_WORLD_TITLE)).toBeVisible();
    await shell.openFromMenu('biblioteca');
    await expect(page).toHaveURL(`/?mundo=${GO_WORLD}#biblioteca`);

    await page.goBack();

    await expect(shell.heading('campana')).toBeVisible();
    await expect(campaign.world(GO_WORLD_TITLE)).toBeVisible();
    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('the first draw', () => {
  test('moves neither the focus nor the scroll', async ({ shell, page }) => {
    await shell.goto(urls.view('metodo'));

    await expect(shell.heading('metodo')).toBeVisible();
    await expect(shell.main).not.toBeFocused();
    expect(await scrollPosition(page)).toBe(0);
  });
});

test.describe('an address without a known view', () => {
  for (const address of ['/', '/#', '/#loquesea']) {
    test(`${address} shows the route and keeps the address`, async ({ shell, page }) => {
      await shell.goto(address);

      await expect(shell.heading('recorrido')).toBeVisible();
      await expect(shell.menuLink('recorrido')).toHaveAttribute('aria-current', 'page');
      await expect(page).toHaveURL(address);
    });
  }
});

test.describe('the skip link', () => {
  test('moves the focus to #main and keeps the address and the view', async ({ shell, page }) => {
    await shell.goto(urls.view('atlas'));

    await page.keyboard.press('Tab');
    await expect(shell.skipLink).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(shell.main).toBeFocused();
    await expect(page).toHaveURL(urls.view('atlas'));
    await expect(shell.heading('atlas')).toBeVisible();
  });
});
