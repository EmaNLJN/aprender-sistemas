import { expect, test } from '../fixtures';
import { ADMIN, errorBody } from '../lib/api-contract';
import { OWN_ROW, pageOf } from '../lib/admin-contract';
import {
  OVERVIEW_DAY,
  OVERVIEW_EMPTY,
  OVERVIEW_WEEK,
  STATS_MESSAGES,
  periodRejection,
  statsError,
} from '../lib/usage-contract';
import { urls } from '../lib/urls';

const PASSWORD = 'una frase larga para el taller';
const OVERVIEW = 'GET /api/admin/stats/overview';

function queryOf(search: string | undefined): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search ?? ''));
}

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({ status: 200, json: pageOf([OWN_ROW]) }));
});

test('opens «Uso del taller» on «Resumen» with one request without a period', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await expect(admin.button('Uso del taller')).toHaveAttribute('aria-pressed', 'true');
  await expect(usage.views().getByRole('button', { name: 'Resumen' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(usage.heading('En el período')).toBeVisible();
  expect(api.callsTo(OVERVIEW)).toHaveLength(1);
  expect(api.callsTo(OVERVIEW)[0]?.search).toBe('');
});

test('fills the period from the answer and shows its dates as they came', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await expect(usage.field('Desde')).toHaveValue('2026-10-01');
  await expect(usage.field('Hasta')).toHaveValue('2026-10-07');
  await expect(
    admin.region.getByText('Del 1/10/2026 al 7/10/2026, por día, en la hora de Buenos Aires.'),
  ).toBeVisible();
  await expect(
    admin.region.getByText(
      'Calculado el 7 de octubre de 2026 a las 12:00. Las cifras se recalculan cada 10 minutos: una cuenta borrada o un «Borrar todo» pueden tardar ese tiempo en verse.',
    ),
  ).toBeVisible();
});

test('shows every figure of the answer with its source and nothing called verified', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await expect(usage.figure('Alumno · Activa')).toContainText('4');
  await expect(usage.figure('Alumno · Activa')).toContainText('Estado actual');
  await expect(usage.figure('Resueltos por primera vez, en el servidor')).toContainText('3');
  await expect(usage.figure('Resueltos por primera vez, importados')).toContainText('1');
  await expect(
    usage.figure('Alumnos que ejecutaron (en todo el período: no es la suma de los intervalos)'),
  ).toContainText('4');
  await expect(admin.region.getByText(/verificad/i)).toHaveCount(0);
});

test('draws the series with its table and its summary, and the drawing out of the accessibility tree', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await expect(usage.table('La serie, por día').getByRole('row')).toHaveCount(8);
  await expect(usage.row('La serie, por día', /^3\/10\/2026/).getByRole('cell')).toHaveText([
    '2',
    '0',
    '1',
    '0',
    '0',
    '1',
    '0',
    '0',
    '2',
    '0',
    '0',
    '0',
    '2',
  ]);
  await expect(
    admin.region.getByText('En el período hubo 6 intentos; el día con más fue el 3/10, con 3.'),
  ).toBeVisible();
  await expect(
    admin.region.getByText(
      'En el período ejecutaron 4 alumnos; el máximo, 2, se repitió en 2 días.',
    ),
  ).toBeVisible();
  await expect.poll(() => usage.drawnSeries('Intentos por resultado')).toBeGreaterThan(1);
  await expect.poll(() => usage.drawnSeries('Alumnos que ejecutaron')).toBe(1);
});

test('applies a weekly period once and draws one row per week', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, (call) => ({
    status: 200,
    json: call.search.includes('granularity=week') ? OVERVIEW_WEEK : OVERVIEW_DAY,
  }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.applyPeriod('2026-10-01', '2026-10-31', 'Semana');
  await expect(usage.table('La serie, por semana').getByRole('rowheader')).toHaveText([
    'Semana del 1/10 al 4/10/2026',
    'Semana del 5/10 al 11/10/2026',
    'Semana del 12/10 al 18/10/2026',
    'Semana del 19/10 al 25/10/2026',
    'Semana del 26/10 al 31/10/2026',
  ]);
  expect(api.callsTo(OVERVIEW)).toHaveLength(2);
  expect(queryOf(api.callsTo(OVERVIEW)[1]?.search)).toEqual({
    from: '2026-10-01',
    to: '2026-10-31',
    granularity: 'week',
  });
  await expect(
    admin.region.getByText(
      'En el período hubo 11 intentos; la semana con más fue la del 5/10, con 7.',
    ),
  ).toBeVisible();
});

test('stops a period of more than 366 days on «Hasta» without asking', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.applyPeriod('2025-09-02', '2026-10-07');
  await expect(admin.region.getByText(STATS_MESSAGES.too_long)).toBeVisible();
  await expect(usage.field('Hasta')).toBeFocused();
  expect(api.callsTo(OVERVIEW)).toHaveLength(1);
});

test('takes a 422 of the server on the period to «Hasta»', async ({
  admin,
  api,
  pageIssues,
  shell,
  usage,
}) => {
  pageIssues.expectIssue(/status of 422/, 'the 422 of a rejected period');
  api.on(OVERVIEW, (call) =>
    call.search === ''
      ? { status: 200, json: OVERVIEW_DAY }
      : { status: 422, json: periodRejection('to', STATS_MESSAGES.too_long) },
  );
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.applyPeriod('2026-01-01', '2026-10-07');
  await expect(admin.region.getByText(STATS_MESSAGES.too_long)).toBeVisible();
  await expect(usage.field('Hasta')).toBeFocused();
});

test('explains a period without attempts and draws nothing', async ({
  admin,
  api,
  shell,
  usage,
}) => {
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_EMPTY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await expect(
    admin.region.getByText(
      'Todavía no hay intentos en este período. Se registran cuando el laboratorio ejecuta en el servidor y el progreso se sincroniza con la cuenta.',
    ),
  ).toBeVisible();
  await expect(usage.bars('Intentos por resultado')).toHaveCount(0);
});

test('waits the Retry-After of a stats timeout and keeps the period', async ({
  admin,
  api,
  page,
  pageIssues,
  shell,
  usage,
}) => {
  pageIssues.expectIssue(/status of 503/, 'the 503 of a stats timeout');
  await page.clock.install();
  api.on(OVERVIEW, (call) =>
    call.search === ''
      ? { status: 200, json: OVERVIEW_DAY }
      : { status: 503, json: statsError('stats_timeout'), headers: { 'Retry-After': '30' } },
  );
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await usage.applyPeriod('2026-10-01', '2026-10-05');
  const alert = admin.region.getByRole('alert');
  await expect(alert).toContainText(STATS_MESSAGES.stats_timeout);
  await expect(alert).toContainText('Podés volver a intentar en 30 segundos.');
  await expect(alert.getByRole('button', { name: 'Reintentar' })).toBeDisabled();
  await expect(usage.field('Hasta')).toHaveValue('2026-10-05');
  await page.clock.runFor(30_000);
  await expect(alert.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
});

test('opens the sign-in on a 401 and asks again for the same period with the same account', async ({
  access,
  api,
  pageIssues,
  shell,
  usage,
}) => {
  pageIssues.expectIssue(/status of 401/, 'the 401 of an expired session');
  api.signInAccount = ADMIN;
  api.on(OVERVIEW, () => ({ status: 200, json: OVERVIEW_DAY }));
  await shell.goto(urls.view('recorrido'));
  await usage.open();
  await expect(usage.heading('En el período')).toBeVisible();
  api.reply(OVERVIEW, { status: 401, json: errorBody('unauthenticated') });
  await usage.applyPeriod('2026-10-01', '2026-10-05');
  await access.signIn(ADMIN.email, PASSWORD);
  await expect(access.heading('Ingresá al taller')).toBeHidden();
  await expect(usage.views().getByRole('button', { name: 'Resumen' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(usage.heading('En el período')).toBeVisible();
  const asked = '?from=2026-10-01&to=2026-10-05&granularity=day';
  expect(api.callsTo(OVERVIEW).map((call) => call.search)).toEqual(['', asked, asked]);
});
