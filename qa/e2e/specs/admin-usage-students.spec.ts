import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import { OWN_ROW, pageOf } from '../lib/admin-contract';
import { OVERVIEW_DAY, STUDENT_ANA, STUDENT_DETAIL, STUDENT_NEVER } from '../lib/usage-contract';
import { urls } from '../lib/urls';

const STUDENTS = 'GET /api/admin/stats/students';
const DETAIL = 'GET /api/admin/stats/students/12';

function queryOf(search: string | undefined): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search ?? ''));
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(async ({ api, shell, usage }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW]) }));
  api.on('GET /api/admin/stats/overview', () => ({ status: 200, json: OVERVIEW_DAY }));
  api.on(STUDENTS, () => ({ status: 200, json: pageOf([STUDENT_NEVER, STUDENT_ANA]) }));
  api.on(DETAIL, () => ({ status: 200, json: STUDENT_DETAIL }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.openView('Alumnos');
  await expect(usage.table('Alumnos')).toBeVisible();
});

test('lists the students with one request of 25 and «Nunca» for whoever never practiced', async ({
  api,
  usage,
}) => {
  expect(api.callsTo(STUDENTS)).toHaveLength(1);
  expect(queryOf(api.callsTo(STUDENTS)[0]?.search)).toEqual({ page: '1', perPage: '25' });
  await expect(usage.row('Alumnos', /Dani Paz/)).toContainText('Nunca');
  await expect(usage.row('Alumnos', /Ana Pérez/)).toContainText('3 en el servidor · 1 importados');
});

test('filters by inactivity and orders by the oldest activity', async ({ api, usage }) => {
  await usage.field('Sin actividad desde').fill('2026-10-01');
  expect(api.callsTo(STUDENTS)).toHaveLength(1);
  await usage
    .field('Ordenar por')
    .selectOption({ label: 'Última actividad, la más vieja primero' });
  await expect.poll(() => api.callsTo(STUDENTS).length).toBe(2);
  expect(queryOf(api.callsTo(STUDENTS)[1]?.search)).toEqual({
    page: '1',
    perPage: '25',
    inactiveSince: '2026-10-01',
    sort: 'lastActivity',
  });
  await expect(usage.table('Alumnos').getByRole('rowheader').first()).toHaveText('Dani Paz');
});

test('asks no detail while listing and hovering, and asks once on «Ver el uso de»', async ({
  api,
  usage,
}) => {
  for (const row of await usage.table('Alumnos').getByRole('row').all()) await row.hover();
  await usage.button('Ver el uso de Ana Pérez').hover();
  expect(api.callsTo(DETAIL)).toHaveLength(0);
  await usage.button('Ver el uso de Ana Pérez').click();
  await expect(usage.heading('Uso de Ana Pérez')).toBeFocused();
  expect(api.callsTo(DETAIL)).toHaveLength(1);
  expect(api.calls.filter((call) => /^\/api\/admin\/users\/\d+$/.test(call.path))).toEqual([]);
});

test('comes back to «Alumnos» as it was, with the focus on its button', async ({ api, usage }) => {
  await usage.button('Ver el uso de Ana Pérez').click();
  await usage.button('Volver a Alumnos').click();
  await expect(usage.button('Ver el uso de Ana Pérez')).toBeFocused();
  await expect(usage.views().getByRole('button', { name: 'Alumnos' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(api.callsTo(STUDENTS)).toHaveLength(1);
});
