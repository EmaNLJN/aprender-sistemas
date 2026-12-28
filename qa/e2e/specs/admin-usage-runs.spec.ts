import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import { OWN_ROW, pageOf } from '../lib/admin-contract';
import {
  NEXT_RUNS,
  OVERVIEW_DAY,
  QUEUE,
  QUEUE_LATER,
  RUNS_FIRST,
  RUNS_OLDER,
} from '../lib/usage-contract';
import { urls } from '../lib/urls';

const QUEUE_ROUTE = 'GET /api/admin/queue';
const RUNS_ROUTE = 'GET /api/admin/runs';

function queryOf(search: string | undefined): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search ?? ''));
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW]) }));
  api.on('GET /api/admin/stats/overview', () => ({ status: 200, json: OVERVIEW_DAY }));
  api.on(RUNS_ROUTE, (call) => ({
    status: 200,
    json: queryOf(call.search).cursor === NEXT_RUNS ? RUNS_OLDER : RUNS_FIRST,
  }));
});

test('asks for the queue and the runs once each and shows «—» for a missing percentile', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(QUEUE_ROUTE, () => ({ status: 200, json: QUEUE }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.openView('Ejecuciones');
  await expect(usage.table('Ejecuciones, de la más nueva a la más vieja')).toBeVisible();
  expect(api.callsTo(QUEUE_ROUTE)).toHaveLength(1);
  expect(api.callsTo(RUNS_ROUTE)).toHaveLength(1);
  await expect(usage.figure('Espera hasta empezar (mediana · p95)')).toContainText('1,5 s · —');
  await expect(usage.table('Fallas del sandbox, por motivo').getByRole('rowheader')).toHaveText([
    'Sandbox ocupado',
    'gpu_on_fire',
  ]);
  await expect(
    admin.region.getByText(
      'El taller guarda las ejecuciones 14 días: las anteriores ya no existen.',
    ),
  ).toBeVisible();
});

test('asks nothing in five minutes without an action, and «Actualizar» asks the queue once', async ({
  admin,
  api,
  page,
  shell,
  usage,
}) => {
  await page.clock.install();
  api.on(QUEUE_ROUTE, () => ({
    status: 200,
    json: api.callsTo(QUEUE_ROUTE).length > 1 ? QUEUE_LATER : QUEUE,
  }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.openView('Ejecuciones');
  await expect(admin.region.getByText('Actualizada a las 12:00.')).toBeVisible();
  const adminCalls = () => api.calls.filter((call) => call.path.startsWith('/api/admin')).length;
  const before = adminCalls();
  await page.clock.runFor('05:00');
  expect(adminCalls()).toBe(before);
  await usage.button('Actualizar').click();
  await expect(admin.region.getByText('Actualizada a las 12:05.')).toBeVisible();
  expect(api.callsTo(QUEUE_ROUTE)).toHaveLength(2);
  expect(api.callsTo(RUNS_ROUTE)).toHaveLength(1);
});

test('filters by «Falla del sandbox» and pages with the cursor, keeping the filter', async ({
  api,
  shell,
  usage,
}) => {
  api.on(QUEUE_ROUTE, () => ({ status: 200, json: QUEUE }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.openView('Ejecuciones');
  await usage.field('Estado').selectOption({ label: 'Falla del sandbox' });
  await expect.poll(() => api.callsTo(RUNS_ROUTE).length).toBe(2);
  await expect(usage.button('Más viejas')).toBeEnabled();
  await usage.button('Más viejas').click();
  await expect(usage.button('Volver a las más nuevas')).toBeVisible();
  await expect(usage.button('Más viejas')).toHaveCount(0);
  expect(api.callsTo(RUNS_ROUTE).map((call) => queryOf(call.search))).toEqual([
    {},
    { status: 'infra_error' },
    { status: 'infra_error', cursor: NEXT_RUNS },
  ]);
});

test('keeps the focus in the view when a button waits or goes away', async ({
  api,
  page,
  shell,
  usage,
}) => {
  api.on(QUEUE_ROUTE, () => ({ status: 200, json: QUEUE }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.openView('Ejecuciones');
  await usage.button('Actualizar').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => api.callsTo(QUEUE_ROUTE).length).toBe(2);
  await expect(usage.button('Actualizar')).toBeFocused();
  await usage.button('Más viejas').focus();
  await page.keyboard.press('Enter');
  await expect(usage.button('Más viejas')).toHaveCount(0);
  await expect(usage.heading('Ejecuciones')).toBeFocused();
});
