import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { ADMIN, errorBody } from '../lib/api-contract';
import { ANA_ROW, LEAVING_ROW, OWN_ROW, adminError, pageOf } from '../lib/admin-contract';
import { curriculumIds } from '../lib/curriculum';
import { ACCOUNT_RUNS, STUDENT_DETAIL, detailOfAll } from '../lib/usage-contract';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';
const DETAIL = 'GET /api/admin/stats/students/12';
const RUNS = 'GET /api/admin/runs';

function queryOf(search: string | undefined): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search ?? ''));
}

async function traces(page: Page): Promise<string> {
  return page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
      cookie: document.cookie,
      url: location.href,
      state: history.state as unknown,
    }),
  );
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({
    status: 200,
    json: pageOf([OWN_ROW, ANA_ROW, LEAVING_ROW]),
  }));
  api.on(RUNS, () => ({ status: 200, json: ACCOUNT_RUNS }));
});

test('opens the usage from «Cuentas», says it is logged and asks nothing else', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await expect(admin.button('Ver el uso de Carla Díaz')).toHaveCount(0);
  await admin.button('Ver el uso de Ana Pérez').click();
  await expect(usage.heading('Uso de Ana Pérez')).toBeFocused();
  await expect(admin.button('Cuentas')).toHaveAttribute('aria-pressed', 'true');
  await expect(
    admin.region.getByText(
      'Esta consulta queda registrada: el taller anota qué admin miró el uso de cada cuenta.',
    ),
  ).toBeVisible();
  expect(api.callsTo(DETAIL)).toHaveLength(1);
  expect(queryOf(api.callsTo(DETAIL)[0]?.search)).toEqual({});
  expect(api.callsTo('GET /api/admin/users/12')).toHaveLength(0);
  expect(api.callsTo(RUNS)).toHaveLength(0);
});

test('shows flags but no option and no spread of options', async ({ admin, api, shell, usage }) => {
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  const attempted = usage.row('Ejercicios', /rust-02/);
  await expect(attempted).toContainText('Respondió y no acertó');
  await expect(attempted).toContainText('No compiló');
  await expect(attempted).toContainText('2 pistas');
  await expect(admin.region.getByRole('list', { name: /^Opciones/ })).toHaveCount(0);
  await expect(admin.region.getByText(/Opción \d/)).toHaveCount(0);
  await expect(
    admin.region.getByRole('meter', { name: 'Minutos de sandbox: 1,5 de 30' }),
  ).toBeVisible();
  await expect.poll(() => usage.drawnSeries('Actividad')).toBe(1);
  await expect(admin.region.getByText(/verificad/i)).toHaveCount(0);
});

test('asks exactly once more with another period', async ({ admin, api, shell, usage }) => {
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  await expect(usage.field('Desde')).toHaveValue('2026-10-01');
  await usage.applyPeriod('2026-10-01', '2026-10-05');
  await expect.poll(() => api.callsTo(DETAIL).length).toBe(2);
  expect(queryOf(api.callsTo(DETAIL)[1]?.search)).toEqual({
    from: '2026-10-01',
    to: '2026-10-05',
    granularity: 'day',
  });
});

test('returns to «Cuentas» as it was, with the focus on «Ver el uso de Ana Pérez»', async ({
  admin,
  api,
  shell,
}) => {
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  await admin.button('Volver a Cuentas').click();
  await expect(admin.button('Ver el uso de Ana Pérez')).toBeFocused();
  await expect(admin.actions(/Ana Pérez/).getByRole('button')).toHaveCount(3);
  expect(api.callsTo('GET /api/admin/users')).toHaveLength(1);
});

test('explains an account that is being deleted and asks the list again', async ({
  admin,
  api,
  pageIssues,
  shell,
}) => {
  pageIssues.expectIssue(/status of 404/, 'the 404 of an account that is being deleted');
  api.on(DETAIL, () => ({ status: 404, json: adminError('not_found') }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  await expect(admin.region.getByText('Esa cuenta ya no existe o se está borrando.')).toBeVisible();
  await admin.button('Volver').click();
  await expect.poll(() => api.callsTo('GET /api/admin/users').length).toBe(2);
});

test('shows its runs inside the detail with one request', async ({ admin, api, shell, usage }) => {
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  await admin.button('Ver sus ejecuciones').click();
  await expect(usage.table('Sus ejecuciones de los últimos 14 días')).toBeVisible();
  expect(api.callsTo(RUNS)).toHaveLength(1);
  expect(queryOf(api.callsTo(RUNS)[0]?.search)).toEqual({ user: '12' });
  await expect(usage.heading('Uso de Ana Pérez')).toBeVisible();
});

test('keeps the usage where it was after signing in again, without asking it again', async ({
  access,
  admin,
  api,
  pageIssues,
  shell,
  usage,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
  api.signInAccount = ADMIN;
  api.on(DETAIL, (call) =>
    call.search === ''
      ? { status: 200, json: STUDENT_DETAIL }
      : { status: 401, json: errorBody('unauthenticated') },
  );
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  await usage.applyPeriod('2026-10-01', '2026-10-05');
  await access.signIn(ADMIN.email, PASSWORD);
  await expect(access.heading('Ingresá al taller')).toBeHidden();
  await expect(admin.button('Aplicar')).toBeFocused();
  await expect(admin.button('Reintentar')).toBeEnabled();
  await expect(usage.field('Hasta')).toHaveValue('2026-10-05');
  expect(api.callsTo(DETAIL)).toHaveLength(2);
});

test('keeps nothing of the account after closing the administration', async ({
  admin,
  api,
  page,
  shell,
}) => {
  const logged: string[] = [];
  page.on('console', (message) => logged.push(message.text()));
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  const before = await traces(page);
  await admin.open();
  const address = page.url();
  await admin.button('Ver el uso de Ana Pérez').click();
  await admin.button('Ver sus ejecuciones').click();
  expect(page.url()).toBe(address);
  await admin.button('Volver a Cuentas').click();
  await admin.button('Cerrar').click();
  const after = await traces(page);
  expect(after).toBe(before);
  for (const value of [ANA_ROW.name, ANA_ROW.email]) expect(after).not.toContain(value);
  expect(
    logged.filter((text) => text.includes(ANA_ROW.email) || text.includes(ANA_ROW.name)),
  ).toEqual([]);
});

test('does not scroll sideways at 320 px in the usage of an account', async ({
  admin,
  api,
  page,
  shell,
  usage,
}) => {
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await page.setViewportSize({ width: 320, height: 800 });
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  await admin.button('Ver sus ejecuciones').click();
  await expect(usage.table('Sus ejecuciones de los últimos 14 días')).toBeVisible();
  await expect.poll(() => usage.drawnSeries('Actividad')).toBe(1);
  expect(await admin.region.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
    true,
  );
});

test('keeps a long email inside its own column', async ({ admin, api, shell, usage }) => {
  const account = {
    ...STUDENT_DETAIL.data.account,
    email: 'maria.de.los.angeles.fernandez@escuela-tecnica.edu.ar',
  };
  api.on(DETAIL, () => ({
    status: 200,
    json: { ...STUDENT_DETAIL, data: { ...STUDENT_DETAIL.data, account } },
  }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  await admin.button('Ver el uso de Ana Pérez').click();
  const email = usage.figure('Email').getByRole('definition');
  await expect(email).toHaveText(account.email);
  expect(await email.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test('measures how long a grid with every exercise takes to draw (SC-008)', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(DETAIL, () => ({ status: 200, json: detailOfAll() }));
  await shell.goto(urls.view('recorrido'));
  await admin.open();
  const started = Date.now();
  await admin.button('Ver el uso de Ana Pérez').click();
  const rows = Object.keys(curriculumIds.exercises).length;
  await expect(usage.table('Ejercicios').getByRole('row')).toHaveCount(rows + 1);
  test.info().annotations.push({
    type: 'SC-008',
    description: `la grilla de ${rows} ejercicios: ${Date.now() - started} ms`,
  });
});
