import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { INVITATION, STUDENT, errorBody } from '../lib/api-contract';
import {
  blockContentCopy,
  blockCopyWrites,
  copySaved,
  readStoredCopy,
  replaceStoredCopy,
  watchCopySaved,
} from '../lib/content-copy';
import {
  CONTENT_VERSION,
  PORTION_NAMES,
  PORTION_PATHS,
  isPortion,
  isSession,
  portionData,
  portionEtag,
} from '../lib/content-portions';
import { trackContentRequests, trackSessionRequests } from '../lib/content-requests';
import { curriculumIds, frozenProgress, type StorageKey } from '../lib/curriculum';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { urls } from '../lib/urls';
import type { StorageControl } from '../fixtures/storage-control';

const ABORTED = /net::ERR_FAILED/;
const CONNECTING = 'Conectando con el taller…';
const NEXT_VERSION = 'b'.repeat(32);
const NOTICE = '#content-copy-notice';
const COPY_DAY = new Date('2026-10-07T15:00:00-03:00');
const NOTICE_TEXT =
  'No se pudo traer el contenido del servidor del taller. Estás usando la copia que guardó este navegador, que estaba al día el 7 de octubre de 2026. Tu progreso sigue guardado en este navegador. Recargá la página más tarde para traer el contenido al día.';
const STORAGE_KEYS = Object.keys(frozenProgress) as StorageKey[];

interface StoredCopy {
  format: number;
  version: string;
  confirmedAt: string;
  portions: Record<string, { etag: string; data: unknown }>;
}

async function expectProgressUntouched(storage: StorageControl): Promise<void> {
  const stored = await storage.snapshot();
  for (const key of STORAGE_KEYS) expect(stored[key]).toBe(frozenProgress[key]);
  expect(Object.keys(stored).filter((key) => key.includes(':respaldo'))).toEqual([]);
}

async function cutTheServer(page: Page): Promise<void> {
  await page.route(isSession, (route) => route.abort());
}

function trackPortionStatuses(page: Page): number[] {
  const statuses: number[] = [];
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (/^\/api\/(exercises|worlds|workshops|atlas|guide)$/.test(pathname))
      statuses.push(response.status());
  });
  return statuses;
}

test.describe('the copy of the content', () => {
  test('is saved with the version, the date and the 17 portions with their ETag, without touching the progress', async ({
    shell,
    storage,
    context,
    page,
  }) => {
    await storage.seed(frozenProgress);
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    const copy = (await readStoredCopy(page)) as StoredCopy;
    expect(copy.format).toBe(1);
    expect(copy.version).toBe(CONTENT_VERSION);
    expect(Number.isNaN(Date.parse(copy.confirmedAt))).toBe(false);
    expect(Object.keys(copy.portions).sort()).toEqual([...PORTION_NAMES].sort());
    for (const name of PORTION_NAMES) {
      expect(copy.portions[name]?.etag).toBe(portionEtag(name));
      expect(copy.portions[name]?.data).toEqual(portionData(name));
    }
    await expectProgressUntouched(storage);
  });

  test('a new import brings only what changed: 16 answers 304 and one 200', async ({
    shell,
    api,
    context,
    page,
  }) => {
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);

    api.contentVersion = NEXT_VERSION;
    const changedGuide = { ...(portionData('guide') as Record<string, unknown>), changed: true };
    api.on(`GET ${PORTION_PATHS.guide}`, () => ({
      status: 200,
      headers: { ETag: '"changed-guide"', 'Content-Version': NEXT_VERSION },
      json: changedGuide,
    }));
    const sessionRequests = trackSessionRequests(page);
    const statuses = trackPortionStatuses(page);
    await page.reload();
    await expect(shell.heading('recorrido')).toBeVisible();

    expect(sessionRequests).toHaveLength(1);
    expect(statuses.filter((status) => status === 304)).toHaveLength(16);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
  });

  test('with the store of the copy blocked, the workshop still opens from the server', async ({
    shell,
    context,
    page,
  }) => {
    await blockContentCopy(context);
    await watchCopySaved(context);
    const portionRequests = trackContentRequests(page);
    await shell.goto(urls.view('recorrido'));
    await expect(shell.heading('recorrido')).toBeVisible();
    expect(await copySaved(page)).toBe(false);
    await page.reload();
    await expect(shell.heading('recorrido')).toBeVisible();
    expect(portionRequests).toHaveLength(34);
    await expect(shell.contentFailure).toHaveCount(0);
  });

  test('that no longer opens the views is dropped, and «Recargar» asks for the content again', async ({
    shell,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/No se pudo iniciar el taller/, 'the views failing on the damaged copy');
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    const copy = (await readStoredCopy(page)) as StoredCopy;
    const exercises = copy.portions['lab.rust']!;
    exercises.data = (exercises.data as { id: string }[]).map(({ id }) => ({ id }));
    await replaceStoredCopy(page, copy);

    await page.reload();

    await expect(page.getByRole('heading', { name: 'No se pudo abrir el taller' })).toBeVisible();
    const reload = page.getByRole('button', { name: 'Recargar' });
    await expect(reload).toBeFocused();
    const portionRequests = trackContentRequests(page);
    await reload.click();
    await expect(shell.heading('recorrido')).toBeVisible();
    expect(portionRequests).toHaveLength(17);
  });
});

test.describe('two tabs', () => {
  test('one that was still loading does not bring back the copy that «Salir» removed in the other', async ({
    shell,
    api,
    access,
    account,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the session request of the start without the server');
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    // Another version, so the second tab asks for the portions instead of opening with the copy.
    api.contentVersion = NEXT_VERSION;

    const other = await context.newPage();
    // Without the channel between tabs, this one does not hear the sign-out and goes on loading.
    await other.addInitScript(() => Reflect.deleteProperty(window, 'BroadcastChannel'));
    await api.serve(other);
    let releaseGuide = () => {};
    const released = new Promise<void>((resolve) => (releaseGuide = resolve));
    await other.route(isPortion('guide'), async (route) => {
      await released;
      await route.fallback();
    });
    const portionRequests = trackContentRequests(other);
    await other.goto(urls.view('recorrido'));
    await expect.poll(() => portionRequests.length).toBe(17);

    await account.open();
    await account.signOut();
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    releaseGuide();
    expect(await copySaved(other)).toBe(false);
    await other.close();

    await cutTheServer(page);
    await page.reload();
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
    expect(await readStoredCopy(page)).toBeNull();
  });
});

test.describe('without the server', () => {
  test('with a copy opens the views with the notice and its date, out of #main and without moving the focus', async ({
    shell,
    storage,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the session request of the second start');
    await page.clock.install({ time: COPY_DAY });
    await storage.seed(frozenProgress);
    await storage.watchWrites();
    await watchCopySaved(context);
    await shell.goto(urls.exercise('rust-02', 'code'));
    expect(await copySaved(page)).toBe(true);

    await cutTheServer(page);
    await page.reload();

    await expect(page.locator(NOTICE)).toHaveAttribute('role', 'status');
    await expect(page.locator(NOTICE)).toHaveText(NOTICE_TEXT);
    await expect(page.locator(`#main ${NOTICE}`)).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /Experimentá/ })).toBeVisible();
    expect(
      await page.evaluate(() => document.activeElement?.closest('#content-copy-notice') ?? null),
    ).toBeNull();
    await expectProgressUntouched(storage);
    expect(await storage.writes()).toEqual([]);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('the notice fits the screen and leaves the menu free', async ({
      shell,
      context,
      pageIssues,
      page,
    }) => {
      pageIssues.expectIssue(ABORTED, 'the session request of the second start');
      await watchCopySaved(context);
      await shell.goto(urls.view('recorrido'));
      expect(await copySaved(page)).toBe(true);
      await cutTheServer(page);
      await page.reload();
      await expect(page.locator(NOTICE)).toBeInViewport();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await expect(page.locator(NOTICE)).toHaveCSS('position', 'static');
    });
  });

  test('with a token in the URL does not use the copy', async ({
    shell,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the session request with the token');
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    await cutTheServer(page);
    await page.goto('about:blank');
    await page.goto('/#invitacion=k3J8xQ2mN7pL4vR9tY6wZ1aB5cD0eF3gH8iJ2kL7mN4');
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
    await expect(page.locator(NOTICE)).toBeEmpty();
  });

  test('keeps the token of the link through «Reintentar» and opens the sign-up with it', async ({
    shell,
    access,
    api,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 502/, 'the 502 of the first session request');
    api.reply('GET /api/session', {
      status: 502,
      body: '<html>Bad Gateway</html>',
      contentType: 'text/html',
    });
    await page.goto(`/#invitacion=${INVITATION.token}`);
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
    await expect(page).toHaveURL(/\/$/);
    await shell.retryButton.click();
    await expect(access.heading('Creá tu cuenta')).toBeVisible();
    await expect(page.getByText(`Te invitaron con ${INVITATION.email}.`)).toBeVisible();
    expect(api.callsTo('GET /api/session')).toHaveLength(2);
    expect(api.callsTo('POST /api/auth/invitations/lookup')[0]?.body).toEqual({
      token: INVITATION.token,
    });
  });

  test('a browser that published a new version and could not keep it does not open the old one', async ({
    shell,
    api,
    storage,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the session request of the third start');
    await storage.seed(frozenProgress);
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);

    api.contentVersion = NEXT_VERSION;
    const blocked = await blockCopyWrites(context);
    await page.reload();
    await expect(shell.heading('recorrido')).toBeVisible();
    expect(await copySaved(page)).toBe(false);
    expect(await readStoredCopy(page)).toBeNull();
    await blocked.dispose();

    await cutTheServer(page);
    await page.reload();
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
    await expectProgressUntouched(storage);
  });
});

test.describe('the session decides', () => {
  test.describe('without an account', () => {
    test.use({ sessionAccount: null });

    test('asks for no portion until the sign-in, and then starts without reloading', async ({
      access,
      lab,
      page,
    }) => {
      const portionRequests = trackContentRequests(page);
      await page.goto(urls.exercise('rust-02', 'code'));
      await expect(access.heading('Ingresá al taller')).toBeVisible();
      expect(portionRequests).toHaveLength(0);
      await markDocument(page);
      await access.signIn(STUDENT.email, 'una contraseña larga de prueba');
      await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
      expect(portionRequests).toHaveLength(17);
      expect(await documentWasReloaded(page)).toBe(false);
    });
  });

  test('a 401 in a portion asks for the sign-in and repeats the round without reloading', async ({
    api,
    access,
    lab,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of the guide');
    api.reply(`GET ${PORTION_PATHS.guide}`, { status: 401, json: errorBody('unauthenticated') });
    const sessionRequests = trackSessionRequests(page);
    const portionRequests = trackContentRequests(page);
    await page.goto(urls.exercise('rust-02', 'code'));
    await expect(page.getByText('Tu sesión venció. Ingresá de nuevo para seguir.')).toBeVisible();
    await markDocument(page);
    await access.signIn(STUDENT.email, 'una contraseña larga de prueba');
    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
    expect(sessionRequests).toHaveLength(2);
    expect(portionRequests).toHaveLength(34);
    expect(await documentWasReloaded(page)).toBe(false);
  });

  test('a 401 asks for the sign-in without waiting for a portion that never answers', async ({
    api,
    access,
    lab,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of the guide');
    api.reply(`GET ${PORTION_PATHS.guide}`, { status: 401, json: errorBody('unauthenticated') });
    let hung = false;
    await page.route(isPortion('lab.rust'), async (route) => {
      if (hung) return route.fallback();
      hung = true;
    });
    await page.goto(urls.exercise('rust-02', 'code'));
    // Well under the 20 s of the attempt: the default wait of an assertion is 5 s.
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await access.signIn(STUDENT.email, 'una contraseña larga de prueba');
    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises['rust-02'].title);
  });

  test('a 403 shows the access error and does not use the copy', async ({
    shell,
    api,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 403/, 'the 403 of the guide');
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    api.contentVersion = NEXT_VERSION;
    api.reply(`GET ${PORTION_PATHS.guide}`, {
      status: 403,
      json: { message: 'Prohibido.', code: 'forbidden' },
    });
    await page.reload();
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'access');
    await expect(shell.contentAlert).toHaveText(
      'Tu cuenta no puede ver el contenido del taller. Si creés que es un error, consultá con quien administra el taller.',
    );
  });

  test('a session that answers user: null leaves no copy', async ({
    shell,
    api,
    access,
    context,
    page,
  }) => {
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    api.account = null;
    await page.reload();
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await expect.poll(() => readStoredCopy(page)).toBeNull();
  });

  test('«Salir» leaves no copy, even if the next start does not reach the server', async ({
    shell,
    account,
    context,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(ABORTED, 'the session request after signing out');
    await watchCopySaved(context);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    await cutTheServer(page);
    await account.open();
    await markDocument(page);
    await Promise.all([
      page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame()),
      account.signOut(),
    ]);
    await expect(shell.contentFailure).toHaveAttribute('data-failure', 'network');
    expect(await documentWasReloaded(page)).toBe(true);
    expect(await readStoredCopy(page)).toBeNull();
  });
});

test.describe('the wait for the session', () => {
  const tooMany = {
    status: 429,
    headers: { 'Retry-After': '2' },
    json: errorBody('too_many_requests'),
  };

  test.describe('without an account', () => {
    test.use({ sessionAccount: null });

    test('shows «Conectando…» during a 429 and takes it away before the sign-in', async ({
      access,
      api,
      pageIssues,
      page,
    }) => {
      pageIssues.expectIssue(/status of 429/, 'the 429 of the session');
      api.reply('GET /api/session', tooMany);
      await page.goto(urls.view('recorrido'));
      await expect(page.getByText(CONNECTING)).toBeVisible();
      await expect(access.heading('Ingresá al taller')).toBeVisible();
      await expect(page.getByText(CONNECTING)).toHaveCount(0);
    });
  });
});

test.describe('the rounds and the limits', () => {
  test('an import in the middle of the start repeats the session and publishes one version', async ({
    shell,
    api,
    context,
    page,
  }) => {
    api.reply('GET /api/session', {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      json: {
        user: STUDENT,
        features: { passwordReset: false, registration: false },
        contentVersion: NEXT_VERSION,
        catalogs: [],
      },
    });
    await watchCopySaved(context);
    const sessionRequests = trackSessionRequests(page);
    const portionRequests = trackContentRequests(page);
    await shell.goto(urls.view('recorrido'));
    expect(await copySaved(page)).toBe(true);
    expect(sessionRequests).toHaveLength(2);
    expect(portionRequests).toHaveLength(34);
    expect(((await readStoredCopy(page)) as StoredCopy).version).toBe(CONTENT_VERSION);
  });

  test('a 429 with a Retry-After that fits waits and repeats only that request', async ({
    shell,
    api,
    pageIssues,
    page,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'the 429 of the guide');
    api.reply(`GET ${PORTION_PATHS.guide}`, {
      status: 429,
      headers: { 'Retry-After': '1' },
      json: errorBody('too_many_requests'),
    });
    const portionRequests = trackContentRequests(page);
    await shell.goto(urls.view('recorrido'));
    await expect(shell.heading('recorrido')).toBeVisible();
    expect(portionRequests).toHaveLength(18);
    await expect(shell.contentFailure).toHaveCount(0);
  });

  test('a portion request never carries the headers of a change', async ({ shell, api }) => {
    await shell.goto(urls.view('recorrido'));
    const otherThanContent = ['/api/session', '/api/progress'];
    const portions = api.calls.filter((call) => !otherThanContent.includes(call.path));
    expect(portions).toHaveLength(17);
    for (const call of portions) {
      expect(call.xsrf).toBeUndefined();
      expect(call.user).toBeUndefined();
    }
  });
});
