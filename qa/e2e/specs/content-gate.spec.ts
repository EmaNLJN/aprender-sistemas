import type { Page, Route } from '@playwright/test';
import { expect, test } from '../fixtures';
import { copySaved, watchCopySaved } from '../lib/content-copy';
import { isPortion, isSession, portionHeaders } from '../lib/content-portions';
import { trackContentRequests, trackSessionRequests } from '../lib/content-requests';
import { curriculumIds, frozenProgress, type StorageKey } from '../lib/curriculum';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { readStorageAccess, watchStorageAccess } from '../lib/storage-access';
import { urls } from '../lib/urls';
import type { StorageControl } from '../fixtures/storage-control';
import type { CampaignPage } from '../pages/campaign';
import type { LabPage } from '../pages/lab';
import type { ShellPage } from '../pages/shell';
import type { SystemsPage } from '../pages/systems';

interface Pages {
  lab: LabPage;
  campaign: CampaignPage;
  systems: SystemsPage;
  shell: ShellPage;
}

const STORAGE_KEYS = Object.keys(frozenProgress) as StorageKey[];
const PROGRESS_SAVED = 'Tu progreso sigue guardado';
const ABORTED = /net::ERR_FAILED/;
const PORTIONS_PER_START = 17;

async function failFirstSessionThenFallBack(page: Page, fail: (route: Route) => Promise<void>) {
  let requests = 0;
  await page.route(isSession, async (route) => {
    requests += 1;
    if (requests === 1) await fail(route);
    else await route.fallback();
  });
}

test.describe('the five deep links and the full reload', () => {
  const links = [
    {
      name: '?ejercicio=&paso=#laboratorio',
      url: urls.exercise('rust-02', 'code'),
      expectView: async ({ lab }: Pick<Pages, 'lab'>) => {
        await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
        await expect(lab.tab('code')).toHaveAttribute('aria-selected', 'true');
      },
    },
    {
      name: '?campana=&ejercicio=#laboratorio',
      url: urls.campaignMission('rust-world-1', 'rust-02'),
      expectView: async ({ lab }: Pick<Pages, 'lab'>) => {
        await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
        await expect(lab.tab('learn')).toHaveAttribute('aria-selected', 'true');
      },
    },
    {
      name: '?sistema=&ejercicio=#laboratorio',
      url: urls.systemsCode('cache', 'go-113'),
      expectView: async ({ lab, shell }: Pick<Pages, 'lab' | 'shell'>) => {
        await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['go-113'].title);
        await expect(lab.tab('code')).toHaveAttribute('aria-selected', 'true');
        await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
      },
    },
    {
      name: '?mundo=#campana',
      url: urls.world('rust-world-2'),
      expectView: async ({ campaign, shell }: Pick<Pages, 'campaign' | 'shell'>) => {
        await expect(shell.menuLink('campana')).toHaveAttribute('aria-current', 'page');
        await expect(campaign.world('Puerto de señales')).toBeVisible();
      },
    },
    {
      name: '?lenguaje=&taller=&parte=#sistemas',
      url: urls.workshop('go', 'cache', 'ship'),
      expectView: async ({ systems, shell }: Pick<Pages, 'systems' | 'shell'>) => {
        await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
        await expect(systems.workshopHeading('Una caché que aprende tus visitas')).toBeVisible();
        await expect(systems.part('ship')).toHaveAttribute('aria-pressed', 'true');
      },
    },
  ];

  for (const link of links) {
    test(`${link.name} opens with the 17 portions and reloads with the session alone`, async ({
      shell,
      lab,
      campaign,
      systems,
      context,
      page,
    }) => {
      await watchCopySaved(context);
      const portionRequests = trackContentRequests(page);
      const sessionRequests = trackSessionRequests(page);

      await shell.goto(link.url);
      await link.expectView({ lab, campaign, systems, shell });
      expect(await copySaved(page)).toBe(true);
      expect(portionRequests).toHaveLength(PORTIONS_PER_START);
      expect(sessionRequests).toHaveLength(1);
      await expect(shell.contentFailure).toHaveCount(0);

      await markDocument(page);
      await page.reload();
      await shell.contentFailure.or(page.locator('#main h1')).first().waitFor();
      expect(await documentWasReloaded(page)).toBe(true);
      await link.expectView({ lab, campaign, systems, shell });
      expect(portionRequests).toHaveLength(PORTIONS_PER_START);
      expect(sessionRequests).toHaveLength(2);
      await expect(page).toHaveURL(link.url);
    });
  }
});

test.describe('the content does not arrive', () => {
  const failures: {
    name: string;
    kind: string;
    url: (url: URL) => boolean;
    respond: (route: Route) => Promise<void>;
    console?: RegExp;
  }[] = [
    {
      name: 'the session request is aborted',
      kind: 'network',
      url: isSession,
      respond: (route) => route.abort(),
      console: ABORTED,
    },
    {
      name: 'a portion answers 404',
      kind: 'status',
      url: isPortion('guide'),
      respond: (route) => route.fulfill({ status: 404, body: 'no existe' }),
      console: /status of 404/,
    },
    {
      name: 'a portion answers 500',
      kind: 'status',
      url: isPortion('guide'),
      respond: (route) => route.fulfill({ status: 500, body: 'falló' }),
      console: /status of 500/,
    },
    {
      name: 'the body of a portion is not JSON',
      kind: 'body',
      url: isPortion('guide'),
      respond: (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: portionHeaders('guide'),
          body: '<<<basura>>>',
        }),
    },
    {
      name: 'a portion does not arrive',
      kind: 'network',
      url: isPortion('atlas.go'),
      respond: (route) => route.abort(),
      console: ABORTED,
    },
    {
      name: 'a portion has another shape',
      kind: 'shape',
      url: isPortion('quests.rust'),
      respond: (route) =>
        route.fulfill({ status: 200, headers: portionHeaders('quests.rust'), json: {} }),
    },
  ];

  for (const failure of failures) {
    test(`shows the error and leaves the progress untouched when ${failure.name}`, async ({
      shell,
      storage,
      context,
      pageIssues,
      page,
    }) => {
      if (failure.console) pageIssues.expectIssue(failure.console, `the ${failure.name} request`);
      await page.route(failure.url, failure.respond);
      await storage.seed(frozenProgress);
      await watchStorageAccess(context);

      await shell.goto(urls.exercise('rust-02', 'code'));

      await expect(shell.contentAlert).toContainText(PROGRESS_SAVED);
      await expect(shell.contentFailure).toHaveAttribute('data-failure', failure.kind);
      await expect(shell.retryButton).toBeVisible();
      await expect(page.getByRole('tab', { name: /Experimentá/ })).toHaveCount(0);
      await expect(shell.menu).toHaveCount(1);
      await expectProgressUntouched({ storage, page });
    });
  }

  test('shows the error when the session outlasts the 20 s cap', async ({
    shell,
    storage,
    context,
    page,
  }) => {
    await page.clock.install();
    await page.route(isSession, () => {});
    await storage.seed(frozenProgress);
    await watchStorageAccess(context);

    await page.goto(urls.exercise('rust-02', 'code'));
    await expect(shell.contentFailure).toHaveCount(0);
    await page.clock.fastForward(20_000);

    await expect(shell.contentAlert).toContainText(PROGRESS_SAVED);
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'timeout');
    await expectProgressUntouched({ storage, page });
  });
});

async function expectProgressUntouched({ storage, page }: { storage: StorageControl; page: Page }) {
  expect(await readStorageAccess(page)).toEqual({ reads: 0, writes: 0 });
  const stored = await storage.snapshot();
  for (const key of STORAGE_KEYS) expect(stored[key]).toBe(frozenProgress[key]);
  expect(Object.keys(stored).filter((key) => key.includes(':respaldo'))).toEqual([]);
}

test.describe('retrying', () => {
  test('recovers the start on the second session without reloading the page', async ({
    shell,
    lab,
    storage,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the first session request');
    await failFirstSessionThenFallBack(page, (route) => route.abort());
    await storage.seed(frozenProgress);
    const sessionRequests = trackSessionRequests(page);
    await shell.goto(urls.exercise('rust-02', 'code'));
    await expect(shell.contentAlert).toContainText(PROGRESS_SAVED);
    await markDocument(page);
    await watchStorageAccess(context);

    await shell.retryButton.click();

    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
    await expect(lab.tab('code')).toHaveAttribute('aria-selected', 'true');
    await expect(shell.contentFailure).toHaveCount(0);
    expect(await documentWasReloaded(page)).toBe(false);
    expect(sessionRequests).toHaveLength(2);
    const stored = await storage.snapshot();
    for (const key of STORAGE_KEYS) expect(stored[key]).toBe(frozenProgress[key]);
  });

  test('shows the error again when the second session fails too', async ({
    shell,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'both session requests');
    await page.route(isSession, (route) => route.abort());
    const sessionRequests = trackSessionRequests(page);
    await shell.goto(urls.view('recorrido'));

    await shell.retryButton.click();

    await expect(shell.contentAlert).toContainText(PROGRESS_SAVED);
    await expect(shell.retryButton).toBeFocused();
    expect(sessionRequests).toHaveLength(2);
  });
});

test.describe('the keyboard', () => {
  test('leaves the focus on «Reintentar» and Enter operates it', async ({
    shell,
    lab,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the first session request');
    await failFirstSessionThenFallBack(page, (route) => route.abort());

    await shell.goto(urls.exercise('rust-02', 'code'));
    await expect(shell.retryButton).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
    await expect(shell.contentFailure).toHaveCount(0);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  async function expectNoHorizontalOverflow(page: Page) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }

  test('opens a deep link', async ({ shell, lab, page }) => {
    await shell.goto(urls.exercise('rust-02', 'code'));

    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
    await expectNoHorizontalOverflow(page);
  });

  test('shows the error inside the screen and retries with a tap', async ({
    shell,
    lab,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the first session request');
    await failFirstSessionThenFallBack(page, (route) => route.abort());

    await shell.goto(urls.exercise('rust-02', 'code'));

    await expect(shell.contentAlert).toBeInViewport();
    await expect(shell.retryButton).toBeInViewport();
    await expect(shell.retryButton).toBeFocused();
    await expectNoHorizontalOverflow(page);
    await shell.retryButton.click();
    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
  });
});
