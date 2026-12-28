import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { ANA_ROW, OWN_ROW, pageOf } from '../lib/admin-contract';
import { ADMIN, STUDENT } from '../lib/api-contract';
import { documentWasReloaded, markDocument } from '../lib/document-marker';
import { urls } from '../lib/urls';

const ADDRESS = '/#administracion';
const FILE = '**/assets/admin-*.js';
const FAILED = 'No pudimos abrir la administración.';
const LOGGED = /No se pudo abrir la administración/;

function downloadsOf(page: Page): string[] {
  const names: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/assets\/admin-[\w-]+\.js$/.test(pathname)) names.push(pathname);
  });
  return names;
}

test.describe('an admin', () => {
  test.use({ sessionAccount: ADMIN });

  test.beforeEach(({ api }) => {
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, ANA_ROW]) }));
  });

  test('downloads the administration once, when it opens for the first time', async ({
    admin,
    page,
    shell,
  }) => {
    const downloads = downloadsOf(page);
    await shell.goto(urls.view('proyecto'));
    await expect(shell.heading('proyecto')).toBeVisible();
    expect(downloads).toEqual([]);

    await admin.open();
    await expect(admin.title).toBeFocused();
    await admin.button('Cerrar').click();
    await admin.open();
    await expect(admin.title).toBeFocused();

    expect(downloads).toHaveLength(1);
  });

  test('says that it is on its way until it arrives', async ({ admin, page, shell }) => {
    let arrive: () => void = () => undefined;
    const arrival = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    await page.route(FILE, async (route) => {
      await arrival;
      await route.continue();
    });
    await shell.goto(ADDRESS);
    const loading = shell.main.getByText('Cargando la administración…');
    await expect(loading).toBeVisible();

    arrive();

    await expect(admin.title).toBeFocused();
    await expect(loading).toHaveCount(0);
  });

  test('offers to reload when its file is gone, and the reload opens it', async ({
    admin,
    page,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/status of 404/, 'a workshop that was updated with the tab open');
    pageIssues.expectIssue(LOGGED, 'the cause, for whoever operates the workshop');
    await page.route(FILE, (route) => route.fulfill({ status: 404, body: '' }), { times: 1 });
    await shell.goto(ADDRESS);
    const alert = shell.main.getByRole('alert');
    await expect(alert).toContainText(`${FAILED} Recargá la página`);
    await expect(alert).toBeFocused();
    await expect(shell.menu).toBeVisible();
    await markDocument(page);

    await alert.getByRole('button', { name: 'Recargar' }).click();

    await expect.poll(() => documentWasReloaded(page)).toBe(true);
    await expect(page).toHaveURL(ADDRESS);
    await expect(admin.title).toBeFocused();
    await expect(admin.row(/Ana Pérez/)).toBeVisible();
  });

  test('offers to try again without a connection, and opens it when it comes back', async ({
    account,
    admin,
    context,
    page,
    pageIssues,
    shell,
  }) => {
    pageIssues.expectIssue(/ERR_INTERNET_DISCONNECTED/, 'the connection that is cut on purpose');
    pageIssues.expectIssue(LOGGED, 'the cause, for whoever operates the workshop');
    await shell.goto(urls.view('proyecto'));
    await markDocument(page);
    await account.open();
    await context.setOffline(true);
    await page.getByRole('link', { name: 'Administrar el taller' }).click();
    const alert = shell.main.getByRole('alert');
    await expect(alert).toContainText(`${FAILED} Revisá tu conexión`);
    await expect(alert.getByRole('button', { name: 'Recargar' })).toHaveCount(0);

    await context.setOffline(false);
    await alert.getByRole('button', { name: 'Reintentar' }).click();

    await expect(admin.title).toBeFocused();
    expect(await documentWasReloaded(page)).toBe(false);
  });

  test('does not take the focus from somebody who went back to the menu', async ({
    admin,
    page,
    shell,
  }) => {
    let arrive: () => void = () => undefined;
    const arrival = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    await page.route(FILE, async (route) => {
      await arrival;
      await route.continue();
    });
    await shell.goto(ADDRESS);
    await expect(shell.main.getByText('Cargando la administración…')).toBeFocused();
    const link = shell.menu.getByRole('link').first();
    await link.focus();

    arrive();

    await expect(admin.title).toBeVisible();
    await expect(link).toBeFocused();
  });
});

test.describe('a student', () => {
  test.use({ sessionAccount: STUDENT });

  test('never downloads the administration, not even by its address', async ({ page, shell }) => {
    const downloads = downloadsOf(page);
    await shell.goto(ADDRESS);
    await expect(shell.heading('recorrido')).toBeVisible();
    await shell.goto(urls.view('atlas'));
    await expect(shell.heading('atlas')).toBeVisible();
    expect(downloads).toEqual([]);
  });
});
