import { expect, test } from '../fixtures';
import { STUDENT } from '../lib/api-contract';
import { isPortion, portionBody, portionHeaders } from '../lib/content-portions';
import { frozenProgress, type StorageKey } from '../lib/curriculum';
import { urls, type View } from '../lib/urls';

const SERVER_TIME = '2026-10-28T12:00:00.000Z';
const ROUTE_KEY: StorageKey = 'taller-learning-v1';
const LAB_KEY: StorageKey = 'taller-laboratorio-v1';
const CAMPAIGN_KEY: StorageKey = 'taller-campaign-v1';
const SYSTEMS_KEY: StorageKey = 'taller-systems-v1';
const UNREADABLE = '{';
const UNREADABLE_CAMPAIGN = JSON.stringify({
  version: 2,
  seals: {},
  checkpoints: { 'rust-world-1': { passed: true, lastAnswer: 0 } },
});
const UNREADABLE_COPIES: Record<StorageKey, string> = {
  [ROUTE_KEY]: UNREADABLE,
  [LAB_KEY]: UNREADABLE,
  [CAMPAIGN_KEY]: UNREADABLE,
  [SYSTEMS_KEY]: UNREADABLE,
};
// The mark of an import already made keeps the taller from asking about the v1 keys.
const IMPORTED_MARK = { 'taller-v1-importado-marca': JSON.stringify({ userId: 999 }) };
const PROGRESS_VIEWS: View[] = ['campana', 'sistemas', 'laboratorio'];
const UNREADABLE_NOTICE = [
  'No se pudo leer el progreso del recorrido guardado; se conservó una copia en taller-learning-v1:respaldo.',
  'No se pudo leer el progreso de campaña guardado; se conservó una copia en taller-campaign-v1:respaldo.',
  'No se pudo leer el progreso de Sistemas guardado; se conservó una copia en taller-systems-v1:respaldo.',
  'No se pudo leer el progreso del laboratorio guardado; se conservó una copia en taller-laboratorio-v1:respaldo.',
].join(' · ');

interface IntervalWindow {
  __e2eIntervals?: number[];
}

interface BreakableGuide {
  tracks: { rust: { modules: { title: unknown }[] } };
}

test.describe('the start', () => {
  // Each store backs up its unreadable copy when it opens: the backups tell the order.
  test('opens the lab, the route, the campaign and Sistemas, in that order', async ({
    shell,
    storage,
  }) => {
    await storage.seed(UNREADABLE_COPIES);
    await storage.watchWrites();

    await shell.goto(urls.view('recorrido'));

    const backups = (await storage.writes()).filter((write) => write.endsWith(':respaldo'));
    expect(backups).toEqual(
      [LAB_KEY, ROUTE_KEY, CAMPAIGN_KEY, SYSTEMS_KEY].map((key) => `set ${key}:respaldo`),
    );
  });

  test('no store is used before the space of the account is bound', async ({ shell, storage }) => {
    const spaceCopies = Object.fromEntries(
      Object.entries(UNREADABLE_COPIES).map(([key, text]) => [storage.spaceKey(key), text]),
    );
    await storage.seedRaw({ ...UNREADABLE_COPIES, ...spaceCopies, ...IMPORTED_MARK });
    await storage.watchWrites();

    await shell.goto(urls.view('recorrido'));

    const backups = (await storage.rawWrites()).filter((write) => write.endsWith(':respaldo'));
    expect(backups).toHaveLength(4);
    for (const write of backups) expect(write).toContain(storage.spaceKey(''));
  });

  test('the start registers no interval', async ({ context, shell, page }) => {
    await context.addInitScript(() => {
      const delays: number[] = [];
      (window as IntervalWindow).__e2eIntervals = delays;
      const setInterval = window.setInterval.bind(window);
      window.setInterval = ((handler: TimerHandler, delay = 0) => {
        delays.push(delay);
        return setInterval(handler, delay);
      }) as typeof window.setInterval;
    });

    await shell.goto(urls.view('recorrido'));
    await expect(shell.heading('recorrido')).toBeVisible();

    expect(await page.evaluate(() => (window as IntervalWindow).__e2eIntervals)).toEqual([]);
  });

  test('a route that cannot be drawn is reported and the menu keeps working', async ({
    api,
    shell,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/No se pudo mostrar el recorrido\./, 'the guide of this test');
    const guide = JSON.parse(portionBody('guide')) as BreakableGuide;
    guide.tracks.rust.modules[0].title = { broken: true };
    api.on('GET /api/guide', () => ({
      status: 200,
      headers: portionHeaders('guide', api.contentVersion),
      contentType: 'application/json',
      body: JSON.stringify(guide),
    }));
    const reported = page.waitForEvent('console', (message) => message.type() === 'error');

    await page.goto(urls.view('recorrido'));
    await reported;
    await expect(shell.heading('recorrido')).toHaveCount(0);
    await shell.openFromMenu('biblioteca');

    await expect(shell.heading('biblioteca')).toBeVisible();
  });

  test('four unreadable copies give one toast in the order route, campaign, Sistemas and lab', async ({
    shell,
    storage,
  }) => {
    await storage.seed(UNREADABLE_COPIES);

    await shell.goto(urls.view('recorrido'));

    await expect(shell.toast).toHaveText(UNREADABLE_NOTICE);
    const stored = await storage.snapshot();
    for (const key of [ROUTE_KEY, LAB_KEY, CAMPAIGN_KEY, SYSTEMS_KEY])
      expect(stored[`${key}:respaldo`]).toBe(UNREADABLE);
  });

  test('what this version writes is read again without backups or notices', async ({
    shell,
    storage,
    page,
  }) => {
    await storage.seed(frozenProgress);
    await shell.goto(urls.view('recorrido'));
    await shell.switchLanguage('rust');
    await shell.switchLanguage('go');
    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(shell.heading('recorrido')).toBeVisible();

    await expect(shell.toast).toHaveText('');
    const stored = await storage.snapshot();
    expect(Object.keys(stored).filter((key) => key.includes(':respaldo'))).toEqual([]);
  });
});

test.describe('the integrity of the campaign copy', () => {
  test('an unreadable campaign copy survives the start and the navigation', async ({
    shell,
    storage,
  }) => {
    await storage.seed({ [CAMPAIGN_KEY]: UNREADABLE_CAMPAIGN, [LAB_KEY]: frozenProgress[LAB_KEY] });
    await shell.goto(urls.view('recorrido'));

    for (const view of PROGRESS_VIEWS) {
      await shell.openFromMenu(view);
      await expect(shell.heading(view)).toBeVisible();
    }

    const stored = await storage.snapshot();
    expect(stored[CAMPAIGN_KEY]).toBe(UNREADABLE_CAMPAIGN);
    expect(stored[`${CAMPAIGN_KEY}:respaldo`]).toBe(UNREADABLE_CAMPAIGN);
    expect(stored[SYSTEMS_KEY]).toBeUndefined();
  });

  test('an absent campaign key is not created by the start nor by the navigation', async ({
    shell,
    storage,
  }) => {
    await storage.seed({ [LAB_KEY]: frozenProgress[LAB_KEY] });
    await shell.goto(urls.view('recorrido'));

    for (const view of PROGRESS_VIEWS) {
      await shell.openFromMenu(view);
      await expect(shell.heading(view)).toBeVisible();
    }

    const stored = await storage.snapshot();
    expect(stored[CAMPAIGN_KEY]).toBeUndefined();
    expect(stored[SYSTEMS_KEY]).toBeUndefined();
  });
});

test.describe('what is drawn before the content', () => {
  test('the menu, the language switch and the skip link are there while the content loads', async ({
    shell,
    page,
  }) => {
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(isPortion('guide'), async (route) => {
      await released;
      await route.fallback();
    });

    await page.goto(urls.view('recorrido'));
    await expect(page.locator('#main [data-content-gate="loading"]')).toBeVisible();

    await expect(shell.menuLink('recorrido')).toBeVisible();
    await expect(shell.languageButton('rust')).toBeVisible();
    await expect(shell.skipLink).toBeAttached();
    release();
    await expect(shell.heading('recorrido')).toBeVisible();
  });
});

test.describe('what is drawn before the progress', () => {
  test('the menu, the language switch and the skip link are there while the progress loads', async ({
    api,
    shell,
    page,
  }) => {
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    api.on('GET /api/progress', async () => {
      await released;
      return {
        status: 200,
        json: api.progressOf(STUDENT.id).photo(STUDENT.id, api.contentVersion, SERVER_TIME),
      };
    });

    await page.goto(urls.view('recorrido'));
    await expect(page.getByText('Cargando tu progreso…', { exact: true })).toBeVisible();

    await expect(shell.menuLink('recorrido')).toBeVisible();
    await expect(shell.languageButton('rust')).toBeVisible();
    await expect(shell.skipLink).toBeAttached();
    await expect(shell.heading('recorrido')).toHaveCount(0);
    release();
    await expect(shell.heading('recorrido')).toBeVisible();
  });
});

test.describe('behind the access', () => {
  test.use({ sessionAccount: null });

  test('behind the access no page is drawn', async ({ access, shell, page }) => {
    await page.goto(urls.view('campana'));

    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await expect(shell.main).toBeEmpty();
  });

  test('behind the access the stored progress stays as it was', async ({
    access,
    storage,
    page,
  }) => {
    const stored = {
      ...UNREADABLE_COPIES,
      ...Object.fromEntries(
        Object.entries(UNREADABLE_COPIES).map(([key, text]) => [
          `taller-v2:${STUDENT.id}:${key}`,
          text,
        ]),
      ),
    };
    await storage.seedRaw(stored);

    await page.goto(urls.view('campana'));
    await expect(access.heading('Ingresá al taller')).toBeVisible();

    expect(await storage.rawSnapshot()).toEqual(stored);
  });
});
