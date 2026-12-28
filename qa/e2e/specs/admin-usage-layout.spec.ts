import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { ADMIN, STUDENT } from '../lib/api-contract';
import { OWN_ROW, pageOf } from '../lib/admin-contract';
import { curriculumIds } from '../lib/curriculum';
import {
  CURRICULUM,
  OVERVIEW_DAY,
  QUEUE,
  RUNS_FIRST,
  curriculumOfAll,
  overviewOfDays,
} from '../lib/usage-contract';
import { urls } from '../lib/urls';

const OVERVIEW = 'GET /api/admin/stats/overview';
const EXERCISES = 'GET /api/admin/stats/exercises';

async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let presses = 0; presses < 80; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
}

test.describe('an admin', () => {
  test.use({ sessionAccount: ADMIN });

  test.beforeEach(({ api }) => {
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW]) }));
    api.on(EXERCISES, () => ({ status: 200, json: CURRICULUM }));
    api.on('GET /api/admin/queue', () => ({ status: 200, json: QUEUE }));
    api.on('GET /api/admin/runs', () => ({ status: 200, json: RUNS_FIRST }));
  });

  for (const width of [320, 390]) {
    test(`does not scroll sideways at ${width} px and a year of days scrolls inside its chart`, async ({
      admin,
      api,
      page,
      shell,
      usage,
    }) => {
      api.on(OVERVIEW, () => ({ status: 200, json: overviewOfDays(366) }));
      await page.setViewportSize({ width, height: 800 });
      await shell.goto(urls.view('recorrido'));
      await usage.open();
      const chart = usage.chart('Intentos por resultado');
      await expect(chart).toHaveAttribute('tabindex', '0');
      await expect.poll(() => usage.drawnSeries('Intentos por resultado')).toBeGreaterThan(0);
      expect(await chart.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
        true,
      );
      expect(
        await admin.region.evaluate((element) => element.scrollWidth <= element.clientWidth),
      ).toBe(true);
      expect(
        await usage.field('Desde').evaluate((element) => getComputedStyle(element).fontSize),
      ).toBe('16px');
      await usage.openView('Ejercicios');
      await expect(usage.table('Ejercicios')).toBeVisible();
      expect(
        await admin.region.evaluate((element) => element.scrollWidth <= element.clientWidth),
      ).toBe(true);
    });
  }

  test('scrolls a long chart with the keyboard', async ({ api, page, shell, usage }) => {
    api.on(OVERVIEW, () => ({ status: 200, json: overviewOfDays(366) }));
    await page.setViewportSize({ width: 320, height: 800 });
    await shell.goto(urls.view('recorrido'));
    await usage.open();
    const chart = usage.chart('Intentos por resultado');
    await expect.poll(() => usage.drawnSeries('Intentos por resultado')).toBeGreaterThan(0);
    await tabTo(page, chart);
    await expect(chart).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => chart.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('draws without animations or transitions', async ({ admin, api, shell, usage }) => {
      api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
      await shell.goto(urls.view('recorrido'));
      await usage.open();
      await expect.poll(() => usage.drawnSeries('Intentos por resultado')).toBeGreaterThan(0);
      expect(
        await admin.region.evaluate((element) => element.getAnimations({ subtree: true }).length),
      ).toBe(0);
      const durations = await admin.region
        .getByRole('button')
        .evaluateAll((buttons) =>
          buttons.map((button) => getComputedStyle(button).transitionDuration),
        );
      expect(durations.every((duration) => duration === '0s')).toBe(true);
    });
  });

  test('keeps nothing of what it showed and never changes the address', async ({
    admin,
    api,
    page,
    shell,
    usage,
  }) => {
    const logged: string[] = [];
    page.on('console', (message) => logged.push(message.text()));
    api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
    await shell.goto(urls.view('recorrido'));
    const storageBefore = await page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
        cookie: document.cookie,
      }),
    );
    await admin.open();
    const address = page.url();
    const historyLength = await page.evaluate(() => history.length);
    await admin.button('Uso del taller').click();
    await expect(usage.heading('En el período')).toBeVisible();
    await usage.openView('Ejercicios');
    await expect(usage.table('Ejercicios')).toBeVisible();
    await usage.openView('Ejecuciones');
    await expect(usage.table('Ejecuciones, de la más nueva a la más vieja')).toBeVisible();
    expect(page.url()).toBe(address);
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
    await expect(admin.region.getByText(/verificad/i)).toHaveCount(0);
    await expect(
      admin.region.getByRole('button', { name: /export|descarg|copiar|imprim/i }),
    ).toHaveCount(0);
    await expect(admin.region.getByRole('link', { name: /descarg|export/i })).toHaveCount(0);
    await admin.button('Cerrar').click();
    const storageAfter = await page.evaluate(() =>
      JSON.stringify({
        local: { ...localStorage },
        session: { ...sessionStorage },
        cookie: document.cookie,
      }),
    );
    expect(storageAfter).toBe(storageBefore);
    expect(logged.filter((text) => /Caro Díaz|rust-01|2026-10/.test(text))).toEqual([]);
  });

  test('names every exercise of the workshop from its content', async ({ api, shell, usage }) => {
    api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
    api.on(EXERCISES, () => ({ status: 200, json: curriculumOfAll() }));
    await shell.goto(urls.view('recorrido'));
    await usage.open();
    await usage.openView('Ejercicios');
    const expected = Object.entries(curriculumIds.exercises).map(
      ([id, { title }]) => `${title} (${id})`,
    );
    await expect(usage.table('Ejercicios').getByRole('rowheader')).toHaveText(expected);
  });

  test('measures how long the biggest answers take to draw (SC-008)', async ({
    api,
    shell,
    usage,
  }) => {
    const everyExercise = curriculumOfAll();
    api.on(OVERVIEW, () => ({ status: 200, json: overviewOfDays(366) }));
    api.on(EXERCISES, () => ({ status: 200, json: everyExercise }));
    await shell.goto(urls.view('recorrido'));
    const seriesStart = Date.now();
    await usage.open();
    await expect(usage.table('La serie, por día').getByRole('row')).toHaveCount(367);
    await expect.poll(() => usage.drawnSeries('Intentos por resultado')).toBeGreaterThan(0);
    const seriesMs = Date.now() - seriesStart;
    const exercisesStart = Date.now();
    await usage.openView('Ejercicios');
    const rows = Object.keys(curriculumIds.exercises).length;
    await expect(usage.table('Ejercicios').getByRole('row')).toHaveCount(rows + 1);
    const exercisesMs = Date.now() - exercisesStart;
    test.info().annotations.push({
      type: 'SC-008',
      description: `366 días por día: ${seriesMs} ms; ${rows} ejercicios: ${exercisesMs} ms`,
    });
  });
});

test.describe('a student', () => {
  test.use({ sessionAccount: STUDENT });

  test('asks nothing of the statistics, the runs or the queue', async ({ api, shell }) => {
    await shell.goto(urls.view('recorrido'));
    await shell.goto(urls.view('atlas'));
    expect(api.calls.filter((call) => call.path.startsWith('/api/admin'))).toEqual([]);
  });
});
