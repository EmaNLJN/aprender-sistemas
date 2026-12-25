import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { isPortion } from '../lib/content-portions';
import { urls } from '../lib/urls';

const CONTENT_LOADING = 'Cargando el contenido del taller…';
const OPENING = 'Cargando el taller…';

async function holdContent(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(isPortion('guide'), async (route) => {
    await held;
    await route.fallback();
  });
  return release;
}

test('the page says it is opening until its script arrives', async ({ shell, page }) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/*.js', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto(urls.view('recorrido'), { waitUntil: 'commit' });
  await expect(page.getByText(OPENING)).toBeVisible();
  release();

  await expect(shell.heading('recorrido')).toBeVisible();
  await expect(page.getByText(OPENING)).toHaveCount(0);
});

test('the menu shows no counts while the content loads and shows them with it', async ({
  shell,
  page,
}) => {
  const release = await holdContent(page);
  await page.goto(urls.view('recorrido'));
  await expect(shell.main.getByText(CONTENT_LOADING)).toBeVisible();
  await expect(shell.menuLink('campana')).toHaveAccessibleName('Campaña');
  await expect(shell.menuLink('biblioteca')).toHaveAccessibleName('Biblioteca');

  release();

  await expect(shell.menuLink('campana')).toHaveAccessibleName('Campaña 4');
  await expect(shell.menuLink('biblioteca')).toHaveAccessibleName('Biblioteca 15');
});

test('the skip link works while the content loads and keeps the address', async ({
  shell,
  page,
}) => {
  const release = await holdContent(page);
  await page.goto(urls.view('recorrido'));
  await expect(shell.main.getByText(CONTENT_LOADING)).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(shell.skipLink).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(shell.main).toBeFocused();
  await expect(page).toHaveURL(urls.view('recorrido'));
  release();
  await expect(shell.heading('recorrido')).toBeVisible();
});
