import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';
import { intervalFactory, overviewFactory, pointFactory, statsBody } from '../model/usage.factory';
import OverviewView from './OverviewView';
import { PeriodProvider } from './period-context';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import { deferred, routeFetch, type RoutedReply } from './usage-fetch';

const OVERVIEW = '/api/admin/stats/overview';
const TIMEOUT_MESSAGE = 'Las estadísticas tardaron demasiado. Probá de nuevo en un rato.';
const NO_OUTCOMES = { passed: 0, failed: 0, compileError: 0, runtimeError: 0, timeout: 0 };

const DAY = statsBody(
  overviewFactory.build({
    accounts: [
      { role: 'admin', status: 'active', count: 1 },
      { role: 'admin', status: 'disabled', count: 0 },
      { role: 'admin', status: 'deleting', count: 0 },
      { role: 'student', status: 'active', count: 4 },
      { role: 'student', status: 'disabled', count: 1 },
      { role: 'student', status: 'deleting', count: 1 },
    ],
    activeStudents: { lastDay: 1, lastWeek: 2, lastMonth: 3, never: 1 },
    invitations: { pending: 2, expired: 1, pendingAdmin: 1 },
    resetStudents: 1,
    totals: intervalFactory.build({
      attempts: { ...NO_OUTCOMES, passed: 4, failed: 1, compileError: 1 },
      operations: { infraError: 1, canceled: 1 },
      importedAttempts: 1,
      firstSolves: { server: 3, imported: 1 },
      newStudents: 2,
      imports: 1,
      studentsWhoRan: 4,
    }),
    series: [
      pointFactory.build({
        start: '2026-10-01',
        attempts: { ...NO_OUTCOMES, passed: 1, failed: 1 },
        studentsWhoRan: 2,
      }),
      pointFactory.build({
        start: '2026-10-02',
        attempts: { ...NO_OUTCOMES, passed: 3, compileError: 1 },
        studentsWhoRan: 3,
      }),
    ],
  }),
);
const WEEK = statsBody(
  overviewFactory.build({
    totals: intervalFactory.build({ attempts: { ...NO_OUTCOMES, passed: 2 }, studentsWhoRan: 1 }),
    series: ['2026-10-01', '2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26'].map((start) =>
      pointFactory.build({
        start,
        attempts: { ...NO_OUTCOMES, passed: start === '2026-10-05' ? 2 : 0 },
      }),
    ),
  }),
  { from: '2026-10-01', to: '2026-10-31', granularity: 'week' },
);
const EMPTY = statsBody(overviewFactory.build({ series: [pointFactory.build()] }));

function renderOverview(replies: readonly RoutedReply[]) {
  const routed = routeFetch({ [OVERVIEW]: replies });
  const user = renderWithFetch(
    <PeriodProvider>
      <OverviewView ownId={OLGA.id} />
    </PeriodProvider>,
    routed.fetch,
  );
  return { user, routed };
}

function figure(label: string): HTMLElement {
  const term = screen.getByText(label, { selector: 'dt' });
  const item = term.closest('div');
  if (item === null) throw new Error(`no figure for ${label}`);
  return item;
}

async function applyUntil(user: ReturnType<typeof renderOverview>['user'], to: string) {
  fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: to } });
  await user.click(screen.getByRole('button', { name: 'Aplicar' }));
}

beforeEach(() => {
  signInAs();
});

describe('«Resumen»', () => {
  it('asks once without a period and fills the form with the period of the answer', async () => {
    const { routed } = renderOverview([{ status: 200, json: DAY }]);
    await screen.findByRole('heading', { name: 'En el período' });
    await waitFor(() => expect(screen.getByLabelText('Desde')).toHaveValue('2026-10-01'));
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-10-07');
    expect(routed.callsTo(OVERVIEW)).toHaveLength(1);
    expect(routed.calls[0]?.query).toEqual({});
  });

  it('shows every figure of the answer with its source, and the solved figures apart', async () => {
    renderOverview([{ status: 200, json: DAY }]);
    await screen.findByRole('heading', { name: 'En el período' });
    expect(figure('Alumno · Activa')).toHaveTextContent('4Estado actual');
    expect(figure('Alumno · Borrándose')).toHaveTextContent('1Estado actual');
    expect(figure('Admin · Deshabilitada')).toHaveTextContent('0Estado actual');
    expect(figure('Hicieron «Borrar todo» alguna vez')).toHaveTextContent('1');
    expect(figure('Activos en los últimos 30 días')).toHaveTextContent('3');
    expect(figure('Nunca tuvieron actividad')).toHaveTextContent('1');
    expect(figure('De admin, pendientes')).toHaveTextContent('1');
    expect(figure('No compiló')).toHaveTextContent('1Historia');
    expect(figure('Falla del sandbox')).toHaveTextContent('1Historia');
    expect(figure('Resueltos por primera vez, en el servidor')).toHaveTextContent('3Estado actual');
    expect(figure('Resueltos por primera vez, importados')).toHaveTextContent('1Estado actual');
    expect(
      figure('Alumnos que ejecutaron (en todo el período: no es la suma de los intervalos)'),
    ).toHaveTextContent('4Historia');
    expect(screen.getByText(/^Resuelto es el estado actual de cada alumno/)).toBeInTheDocument();
    expect(screen.queryByText(/verificad/i)).toBeNull();
  });

  it('draws the two series and a table with one row per interval', async () => {
    renderOverview([{ status: 200, json: DAY }]);
    const table = await screen.findByRole('table', { name: 'La serie, por día' });
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual(['1/10/2026', '2/10/2026']);
    const second = within(table).getByRole('row', { name: /^2\/10\/2026/ });
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['3', '0', '1', '0', '0', '0', '0', '0', '0', '0', '0', '0', '3']);
    expect(screen.getAllByRole('figure').map((chart) => chart.textContent)).toEqual([
      expect.stringMatching(/^Intentos por resultado/),
      expect.stringMatching(/^Alumnos que ejecutaron/),
    ]);
    // 1 + 1 = 2 on 1/10 and 3 + 1 = 4 on 2/10
    expect(
      screen.getByText('En el período hubo 6 intentos; el día con más fue el 2/10, con 4.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('En el período ejecutaron 4 alumnos; el día con más fue el 2/10, con 3.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'La serie cuenta sólo a quien ejecutó código: leer, predecir o marcar el recorrido no deja intentos.',
      ),
    ).toBeInTheDocument();
  });

  it('applies a weekly period once and draws one row per week', async () => {
    const { user, routed } = renderOverview([
      { status: 200, json: DAY },
      { status: 200, json: WEEK },
    ]);
    await screen.findByRole('table', { name: 'La serie, por día' });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-31' } });
    await user.selectOptions(screen.getByLabelText('Agrupar por'), 'week');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    const table = await screen.findByRole('table', { name: 'La serie, por semana' });
    expect(routed.callsTo(OVERVIEW)).toHaveLength(2);
    expect(routed.calls[1]?.query).toEqual({
      from: '2026-10-01',
      to: '2026-10-31',
      granularity: 'week',
    });
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Semana del 1/10 al 4/10/2026',
      'Semana del 5/10 al 11/10/2026',
      'Semana del 12/10 al 18/10/2026',
      'Semana del 19/10 al 25/10/2026',
      'Semana del 26/10 al 31/10/2026',
    ]);
  });

  it('explains a period without attempts instead of drawing', async () => {
    renderOverview([{ status: 200, json: EMPTY }]);
    expect(
      await screen.findByText(
        'Todavía no hay intentos en este período. Se registran cuando el laboratorio ejecuta en el servidor y el progreso se sincroniza con la cuenta.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.queryByRole('table', { name: /^La serie/ })).toBeNull();
  });

  it('keeps the figures marked as updating while the next answer arrives', async () => {
    const next = deferred<FakeReply>();
    const { user } = renderOverview([{ status: 200, json: DAY }, next.promise]);
    await screen.findByRole('heading', { name: 'En el período' });
    await applyUntil(user, '2026-10-31');
    expect(await screen.findByText('Actualizando…')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'En el período' })).toBeInTheDocument();
    next.resolve({ status: 200, json: WEEK });
    expect(await screen.findByRole('table', { name: 'La serie, por semana' })).toBeInTheDocument();
    expect(screen.queryByText('Actualizando…')).toBeNull();
  });

  it('keeps the table of a period that has other figures but no attempts', async () => {
    const totals = intervalFactory.build({ newStudents: 20 });
    const point = pointFactory.build({ start: '2026-10-01', newStudents: 20 });
    renderOverview([
      { status: 200, json: statsBody(overviewFactory.build({ totals, series: [point] })) },
    ]);
    const table = await screen.findByRole('table', { name: 'La serie, por día' });
    expect(within(table).getByRole('row', { name: /^1\/10\/2026/ })).toHaveTextContent('20');
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.getByText(/^Todavía no hay intentos en este período/)).toBeInTheDocument();
  });

  it('asks again on «Reintentar» and draws the answer', async () => {
    const { user, routed } = renderOverview([
      { status: 500, json: { message: 'Algo salió mal.', code: 'server_error' } },
      { status: 200, json: DAY },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'En el período' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(routed.callsTo(OVERVIEW)).toHaveLength(2);
  });

  it('keeps a date that was changed while an answer was on its way', async () => {
    const week = deferred<FakeReply>();
    const { user } = renderOverview([{ status: 200, json: DAY }, week.promise]);
    await screen.findByRole('heading', { name: 'En el período' });
    await waitFor(() => expect(screen.getByLabelText('Hasta')).toHaveValue('2026-10-07'));
    await applyUntil(user, '2026-10-31');
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-10-15' } });
    week.resolve({ status: 200, json: WEEK });
    await screen.findByRole('table', { name: 'La serie, por semana' });
    await waitFor(() => expect(screen.getByLabelText('Agrupar por')).toHaveValue('week'));
    expect(screen.getByLabelText('Desde')).toHaveValue('2026-10-15');
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-10-31');
  });

  it('shows the message and the wait of a stats timeout, and keeps the applied period', async () => {
    const { user } = renderOverview([
      { status: 200, json: DAY },
      {
        status: 503,
        json: { message: TIMEOUT_MESSAGE, code: 'stats_timeout' },
        headers: { 'Retry-After': '30' },
      },
    ]);
    await screen.findByRole('heading', { name: 'En el período' });
    await applyUntil(user, '2026-10-05');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos cargar el resumen.');
    expect(alert).toHaveTextContent(TIMEOUT_MESSAGE);
    expect(alert).toHaveTextContent('Podés volver a intentar en 30 segundos.');
    expect(within(alert).getByRole('button', { name: 'Reintentar' })).toBeDisabled();
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-10-05');
  });
});
