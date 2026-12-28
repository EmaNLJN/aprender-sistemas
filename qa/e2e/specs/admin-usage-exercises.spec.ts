import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import { OWN_ROW, pageOf } from '../lib/admin-contract';
import { curriculumIds } from '../lib/curriculum';
import { CURRICULUM, OVERVIEW_DAY } from '../lib/usage-contract';
import { urls } from '../lib/urls';

const EXERCISES = 'GET /api/admin/stats/exercises';

function titleOf(id: string): string {
  return curriculumIds.exercises[id]?.title ?? id;
}

function queryOf(search: string | undefined): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search ?? ''));
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(async ({ api, shell, usage }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW]) }));
  api.on('GET /api/admin/stats/overview', () => ({ status: 200, json: OVERVIEW_DAY }));
  api.on(EXERCISES, () => ({ status: 200, json: CURRICULUM }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.openView('Ejercicios');
  await expect(usage.table('Ejercicios')).toBeVisible();
});

test('names the exercises from the content and offers the catalogs of the answer, also a new one', async ({
  usage,
}) => {
  await expect(usage.row('Ejercicios', new RegExp(titleOf('rust-01')))).toBeVisible();
  await expect(usage.field('Catálogo').getByRole('option')).toHaveText([
    'Todos',
    'Laboratorio',
    'Campaña',
    'Esenciales',
  ]);
  await expect(
    usage.table('Catálogos').getByRole('rowheader', { name: 'Esenciales · Rust' }),
  ).toBeVisible();
});

test('asks once per filter with the period in force', async ({ api, usage }) => {
  await usage.periodForm().getByRole('button', { name: 'Aplicar' }).click();
  await expect.poll(() => api.callsTo(EXERCISES).length).toBe(2);
  await usage.field('Catálogo').selectOption({ label: 'Laboratorio' });
  await expect.poll(() => api.callsTo(EXERCISES).length).toBe(3);
  await usage.field('Lenguaje').selectOption({ label: 'Rust' });
  await expect.poll(() => api.callsTo(EXERCISES).length).toBe(4);
  const period = { from: '2026-10-01', to: '2026-10-07', granularity: 'day' };
  expect(api.callsTo(EXERCISES).map((call) => queryOf(call.search))).toEqual([
    {},
    period,
    { ...period, catalog: 'lab' },
    { ...period, catalog: 'lab', language: 'rust' },
  ]);
});

test('orders the exercises in the client and leaves the ones nobody started last', async ({
  api,
  usage,
}) => {
  await usage.field('Ordenar por').selectOption({ label: 'Menos resueltos primero' });
  // rust-01 3/6; rust-02 1/3; rust-999 1/4; rust-03 nobody
  await expect(usage.table('Ejercicios').getByRole('rowheader')).toHaveText([
    'rust-999 Retirado',
    `${titleOf('rust-02')} (rust-02)`,
    `${titleOf('rust-01')} (rust-01)`,
    `${titleOf('rust-03')} (rust-03)`,
  ]);
  expect(api.callsTo(EXERCISES)).toHaveLength(1);
});

test('opens the detail of an exercise in place and gives the focus back', async ({
  api,
  usage,
}) => {
  const open = usage.button(`Ver ${titleOf('rust-01')} (rust-01)`);
  await open.click();
  await expect(usage.heading(`${titleOf('rust-01')} (rust-01)`)).toBeFocused();
  await expect(usage.table('Ejercicios')).toBeHidden();
  await expect(usage.table('Pruebas').getByRole('row').nth(1).getByRole('cell')).toHaveText([
    '8',
    '4',
    '1',
  ]);
  const options = usage.page.getByRole('list', {
    name: `Opciones elegidas en la predicción de ${titleOf('rust-01')}`,
  });
  await expect(options.getByRole('listitem')).toHaveCount(3);
  await expect(options.getByRole('listitem').first()).toContainText('4 de 6');
  await usage.button('Volver a Ejercicios').click();
  await expect(open).toBeFocused();
  expect(api.callsTo(EXERCISES)).toHaveLength(1);
});

test('hides a spread under five answers and marks a small sample', async ({ usage }) => {
  const row = usage.row('Ejercicios', new RegExp(titleOf('rust-02')));
  await expect(row).toContainText('2 de 3');
  await expect(row).toContainText('Muestra chica');
  await usage.button(`Ver ${titleOf('rust-02')} (rust-02)`).click();
  await expect(
    usage.page.getByText('3 respuestas. Menos de 5 respuestas: no mostramos cómo se reparten.'),
  ).toBeVisible();
});

test('names the filters that change each table', async ({ usage }) => {
  await usage.field('Lenguaje').selectOption({ label: 'Go' });
  await expect(
    usage.page.getByText('Los filtros elegidos no cambian esta tabla. Fuente: Estado actual.'),
  ).toHaveCount(2);
});
