import { expect, test } from '../fixtures';
import { curriculumIds } from '../lib/curriculum';
import { mountsSinceStart, startCountingMounts, watchMainMounts } from '../lib/main-mounts';
import { urls, type View } from '../lib/urls';

const FROM_THE_ROUTE: View[] = ['campana', 'sistemas', 'atlas', 'biblioteca', 'proyecto', 'metodo'];
const WORKSHOP = Object.keys(curriculumIds.workshops)[0];
const LIBRARY_LANGUAGE_KEY = 'en';

test.beforeEach(async ({ context }) => {
  await watchMainMounts(context);
});

test.describe('one mount per navigation', () => {
  for (const view of FROM_THE_ROUTE) {
    test(`the menu link to #${view} mounts the page once`, async ({ shell, page }) => {
      await shell.goto(urls.view('recorrido'));
      await expect(shell.heading('recorrido')).toBeVisible();
      await startCountingMounts(page);

      await shell.openFromMenu(view);

      await expect(shell.heading(view)).toBeVisible();
      expect(await mountsSinceStart(page)).toBe(1);
    });
  }

  test('Back mounts the previous page once', async ({ shell, page }) => {
    await shell.goto(urls.view('recorrido'));
    await shell.openFromMenu('biblioteca');
    await expect(shell.heading('biblioteca')).toBeVisible();
    await startCountingMounts(page);

    await page.goBack();

    await expect(shell.heading('recorrido')).toBeVisible();
    expect(await mountsSinceStart(page)).toBe(1);
  });

  test('the other language mounts the page once and the active one mounts nothing', async ({
    shell,
    page,
  }) => {
    await shell.goto(urls.view('proyecto'));
    await expect(shell.heading('proyecto')).toBeVisible();
    await startCountingMounts(page);

    await shell.switchLanguage('go');
    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
    expect(await mountsSinceStart(page)).toBe(1);

    await startCountingMounts(page);
    await shell.switchLanguage('go');
    expect(await mountsSinceStart(page)).toBe(0);
  });
});

test.describe('the writes with replaceState mount nothing', () => {
  test('the next phase of an exercise rewrites the query in place', async ({
    shell,
    lab,
    page,
  }) => {
    await shell.goto(urls.exercise('rust-01', 'learn'));
    await expect(lab.exerciseTitle()).toBeVisible();
    await startCountingMounts(page);

    await lab.tab('code').click();

    await page.waitForURL((url) => url.searchParams.get('paso') === 'code');
    expect(await mountsSinceStart(page)).toBe(0);
  });

  test('a workshop part is written by nuqs and mounts nothing', async ({
    shell,
    systems,
    page,
  }) => {
    await shell.goto(urls.workshop('rust', WORKSHOP, 'explore'));
    await expect(systems.part('build')).toBeVisible();
    await startCountingMounts(page);

    await systems.part('build').click();

    await page.waitForURL((url) => url.searchParams.get('parte') === 'build');
    expect(await mountsSinceStart(page)).toBe(0);
  });

  test('a library filter is written by nuqs and mounts nothing', async ({ shell, page }) => {
    await shell.goto(urls.view('biblioteca'));
    await expect(shell.heading('biblioteca')).toBeVisible();
    await startCountingMounts(page);

    await page.getByRole('combobox', { name: 'Filtrar por lenguaje' }).selectOption('rust');

    await page.waitForURL((url) => url.searchParams.get(LIBRARY_LANGUAGE_KEY) === 'rust');
    expect(await mountsSinceStart(page)).toBe(0);
  });
});
