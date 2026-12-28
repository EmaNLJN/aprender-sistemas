import { expect, test } from '../fixtures';
import { ANA_ROW, OWN_ROW, linkFor, pageOf } from '../lib/admin-contract';
import { ADMIN, STUDENT, errorBody, type PublishedAccount } from '../lib/api-contract';
import { urls } from '../lib/urls';

const ADDRESS = '/#administracion';
const LIBRARY_SEARCH = '/?buscar=heap#biblioteca';
const PASSWORD = 'una frase larga para el taller';
const BETO: PublishedAccount = { ...STUDENT, id: 52, name: 'Beto Sosa', email: 'beto@x.com' };
const LINK = { name: 'Administrar el taller' } as const;

test.describe('the administration route for an admin', () => {
  test.use({ sessionAccount: ADMIN });

  test.beforeEach(({ api }) => {
    api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW, ANA_ROW]) }));
    api.on('GET /api/admin/invitations', () => ({ status: 200, json: pageOf([]) }));
  });

  test('opens from «Tu cuenta», with no menu link current', async ({
    account,
    admin,
    shell,
    page,
  }) => {
    await shell.goto(urls.view('campana'));
    await account.open();
    await expect(page.getByRole('link', LINK)).toHaveAttribute('href', '#administracion');
    await page.getByRole('link', LINK).click();

    await expect(page).toHaveURL(ADDRESS);
    await expect(admin.title).toBeFocused();
    await expect(account.dialog).toBeHidden();
    await expect(shell.menu.locator('[aria-current]')).toHaveCount(0);
  });

  test('opens by its link and survives a reload', async ({ admin, shell, page }) => {
    await shell.goto(ADDRESS);
    await expect(admin.title).toBeFocused();
    await expect(admin.row(/Ana Pérez/)).toBeVisible();

    await page.reload();

    await expect(page).toHaveURL(ADDRESS);
    await expect(admin.title).toBeFocused();
  });

  test('«Cerrar» returns to the view of origin with its query', async ({ admin, shell, page }) => {
    await shell.goto(LIBRARY_SEARCH);
    await admin.open();

    await admin.button('Cerrar').click();

    await expect(page).toHaveURL(LIBRARY_SEARCH);
    await expect(shell.heading('biblioteca')).toBeVisible();
    await expect(shell.main).toBeFocused();
  });

  test('«Cerrar» goes to #recorrido when nothing was shown before', async ({
    admin,
    shell,
    page,
  }) => {
    await shell.goto(ADDRESS);

    await admin.button('Cerrar').click();

    await expect(page).toHaveURL(urls.view('recorrido'));
    await expect(shell.main).toBeFocused();
  });

  test('Back leaves it, and comes back to it after «Cerrar»', async ({ admin, shell, page }) => {
    await shell.goto(urls.view('proyecto'));
    await admin.open();

    await page.goBack();
    await expect(shell.heading('proyecto')).toBeVisible();
    await expect(admin.region).toBeHidden();

    await page.goForward();
    await expect(admin.title).toBeFocused();
    await admin.button('Cerrar').click();
    await expect(shell.heading('proyecto')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(ADDRESS);
    await expect(admin.title).toBeVisible();
  });

  test('Back also closes the links of a batch on screen', async ({ admin, api, shell, page }) => {
    api.on('POST /api/admin/invitations', () => ({
      status: 200,
      json: {
        data: [
          {
            email: 'lucia@x.com',
            result: 'created',
            expiresAt: '2026-10-12T15:30:00.000Z',
            url: linkFor('lucia@x.com'),
          },
        ],
      },
    }));
    await shell.goto(urls.view('proyecto'));
    await admin.open();
    await admin.invite(['lucia@x.com']);
    await expect(admin.dialog('Resultado')).toBeVisible();

    await page.goBack();

    await expect(shell.heading('proyecto')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps the address free of names, emails, filters and links', async ({
    admin,
    shell,
    page,
  }) => {
    await shell.goto(ADDRESS);
    await admin.field('Buscar por nombre o email').fill(ANA_ROW.email);
    await admin.button('Buscar').click();
    await admin.openSection('Invitaciones');

    await expect(page).toHaveURL(ADDRESS);
  });

  test('keeps what was typed when the language of the route changes', async ({
    admin,
    shell,
    page,
  }) => {
    await shell.goto(ADDRESS);
    const search = admin.field('Buscar por nombre o email');
    await search.fill('ana');

    await shell.switchLanguage('go');

    await expect(shell.languageButton('go')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#progress-language')).toHaveText('Tu recorrido de Go');
    await expect(search).toHaveValue('ana');
  });

  test('takes the accounts away from an admin who loses the role', async ({
    access,
    admin,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
    api.signInAccount = { ...ADMIN, role: 'student' };
    api.reply('PATCH /api/admin/users/12', { status: 401, json: errorBody('unauthenticated') });
    await shell.goto(ADDRESS);
    await admin.button('Deshabilitar a Ana Pérez').click();
    await admin
      .dialog('¿Deshabilitar la cuenta de Ana Pérez?')
      .getByRole('button', { name: 'Deshabilitar', exact: true })
      .click();
    await access.signIn(ADMIN.email, PASSWORD);

    await expect(access.heading('Ingresá al taller')).toBeHidden();
    await expect(admin.region).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(shell.heading('recorrido')).toBeVisible();

    const callsBefore = api.calls.length;
    await page.reload();
    await expect(shell.heading('recorrido')).toBeVisible();
    await expect(page).toHaveURL(ADDRESS);
    const after = api.calls.slice(callsBefore).filter((call) => call.path.startsWith('/api/admin'));
    expect(after).toEqual([]);
  });

  test('shows the route to a student who takes the place of the admin', async ({
    access,
    admin,
    api,
    pageIssues,
    shell,
    page,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
    api.signInAccount = BETO;
    api.reply('PATCH /api/admin/users/12', { status: 401, json: errorBody('unauthenticated') });
    await shell.goto(ADDRESS);
    await admin.button('Deshabilitar a Ana Pérez').click();
    await admin
      .dialog('¿Deshabilitar la cuenta de Ana Pérez?')
      .getByRole('button', { name: 'Deshabilitar', exact: true })
      .click();
    const callsBefore = api.calls.length;
    await access.signIn(BETO.email, PASSWORD);

    await expect(shell.heading('recorrido')).toBeVisible();
    await expect(page).toHaveURL(ADDRESS);
    await expect(admin.region).toHaveCount(0);
    const after = api.calls.slice(callsBefore).filter((call) => call.path.startsWith('/api/admin'));
    expect(after).toEqual([]);
  });
});

test.describe('the administration route for a student', () => {
  test.use({ sessionAccount: STUDENT });

  test('shows the route, keeps the address and asks nothing of /api/admin', async ({
    account,
    admin,
    api,
    shell,
    page,
  }) => {
    await shell.goto(ADDRESS);

    await expect(shell.heading('recorrido')).toBeVisible();
    await expect(shell.menuLink('recorrido')).toHaveAttribute('aria-current', 'page');
    await expect(admin.region).toHaveCount(0);
    await account.open();
    await expect(account.dialog).toBeVisible();
    await expect(page.getByRole('link', LINK)).toHaveCount(0);
    await expect(page).toHaveURL(ADDRESS);
    expect(api.calls.filter((call) => call.path.startsWith('/api/admin'))).toEqual([]);
  });
});
