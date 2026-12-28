import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BarChart } from '../model/bar-chart';
import { queueFactory, runFactory, runsBody } from '../model/usage.factory';
import { PeriodProvider } from './period-context';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import RunsView from './RunsView';
import { routeFetch, type RoutedReply } from './usage-fetch';

const plot = vi.hoisted(() => ({
  drawBarChart: vi.fn<(host: HTMLElement, frame: HTMLElement, chart: BarChart) => () => void>(),
}));
vi.mock('../lib/plot', () => ({ drawBarChart: plot.drawBarChart }));

const QUEUE = '/api/admin/queue';
const RUNS = '/api/admin/runs';
const NEXT = '019a0000-0000-7000-8000-000000000002';
const BUSY_QUEUE = queueFactory.build({
  data: {
    now: { queued: 2, running: 1, oldestQueuedSeconds: 120, maxWaiting: 32, slots: 4 },
    lastDay: {
      finished: 2,
      waitMs: { p50: 1500, p95: null },
      durationMs: { p50: 500, p95: 900 },
      infraErrors: [
        { reason: 'executor_busy', runs: 1 },
        { reason: 'gpu_on_fire', runs: 2 },
        { reason: null, runs: 5 },
      ],
    },
  },
});
const LATER_QUEUE = queueFactory.build({ meta: { generatedAt: '2026-10-07T15:05:00.000Z' } });
const FIRST_PAGE = runsBody(
  [runFactory.build({ status: 'infra_error', reason: 'executor_busy' })],
  NEXT,
);
const LAST_PAGE = runsBody([runFactory.build({ id: '019a0000-0000-7000-8000-000000000001' })]);

function renderRuns(queue: readonly RoutedReply[], runs: readonly RoutedReply[]) {
  const routed = routeFetch({ [QUEUE]: queue, [RUNS]: runs });
  const user = renderWithFetch(
    <PeriodProvider>
      <RunsView ownId={OLGA.id} />
    </PeriodProvider>,
    routed.fetch,
  );
  return { user, routed };
}

function figure(label: string): HTMLElement {
  const item = screen.getByText(label, { selector: 'dt' }).closest('div');
  if (item === null) throw new Error(`no figure for ${label}`);
  return item;
}

beforeEach(() => {
  signInAs();
});

describe('«Ejecuciones»', () => {
  it('asks for the queue and the runs once each, and shows «—» for a missing percentile', async () => {
    const { routed } = renderRuns(
      [{ status: 200, json: BUSY_QUEUE }],
      [{ status: 200, json: FIRST_PAGE }],
    );
    await screen.findByRole('table', { name: 'Ejecuciones, de la más nueva a la más vieja' });
    expect(routed.callsTo(QUEUE)).toHaveLength(1);
    expect(routed.callsTo(RUNS)).toHaveLength(1);
    expect(routed.callsTo(RUNS)[0]?.query).toEqual({});
    expect(figure('En cola')).toHaveTextContent('2');
    expect(figure('Espera más vieja')).toHaveTextContent('2 minutos');
    expect(figure('Espera hasta empezar (mediana · p95)')).toHaveTextContent('1,5 s · —');
    expect(figure('Duración (mediana · p95)')).toHaveTextContent('0,5 s · 0,9 s');
    const reasons = screen.getByRole('table', { name: 'Fallas del sandbox, por motivo' });
    expect(
      within(reasons)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Sandbox ocupado', 'gpu_on_fire', 'Sin motivo registrado']);
    expect(
      screen.getByText(
        'No cuenta los pedidos rechazados por la cuota o por la cola llena: no quedan registrados.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('El taller guarda las ejecuciones 14 días: las anteriores ya no existen.'),
    ).toBeInTheDocument();
  });

  it('shows the closed list of columns of a run', async () => {
    renderRuns([{ status: 200, json: BUSY_QUEUE }], [{ status: 200, json: FIRST_PAGE }]);
    const table = await screen.findByRole('table', {
      name: 'Ejecuciones, de la más nueva a la más vieja',
    });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Aceptada',
      'Cuenta',
      'Ejercicio',
      'Lenguaje',
      'Estado',
      'Motivo',
      'Fase',
      'Código de salida',
      'Salida cortada',
      'Compilación',
      'Ejecución',
      'Empezó',
      'Terminó',
      'Cancelación pedida',
    ]);
    const row = within(table).getAllByRole('row')[1];
    expect(row).toHaveTextContent('Falla del sandbox');
    expect(row).toHaveTextContent('Sandbox ocupado');
  });

  it('refreshes only the queue on «Actualizar» and says the new time', async () => {
    const { user, routed } = renderRuns(
      [
        { status: 200, json: BUSY_QUEUE },
        { status: 200, json: LATER_QUEUE },
      ],
      [{ status: 200, json: FIRST_PAGE }],
    );
    const before = (await screen.findByText(/^Actualizada a las \d{2}:\d{2}\.$/)).textContent;
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    await vi.waitFor(() =>
      expect(screen.getByText(/^Actualizada a las \d{2}:\d{2}\.$/).textContent).not.toBe(before),
    );
    expect(routed.callsTo(QUEUE)).toHaveLength(2);
    expect(routed.callsTo(RUNS)).toHaveLength(1);
  });

  it('filters by state from the first page and pages with the cursor, keeping the filter', async () => {
    const { user, routed } = renderRuns(
      [{ status: 200, json: BUSY_QUEUE }],
      [
        { status: 200, json: FIRST_PAGE },
        { status: 200, json: FIRST_PAGE },
        { status: 200, json: LAST_PAGE },
        { status: 200, json: FIRST_PAGE },
      ],
    );
    await screen.findByRole('button', { name: 'Más viejas' });
    await user.selectOptions(screen.getByLabelText('Estado'), 'infra_error');
    await vi.waitFor(() => expect(routed.callsTo(RUNS)).toHaveLength(2));
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Más viejas' })).toBeEnabled(),
    );
    await user.click(screen.getByRole('button', { name: 'Más viejas' }));
    await vi.waitFor(() => expect(routed.callsTo(RUNS)).toHaveLength(3));
    expect(
      await screen.findByRole('button', { name: 'Volver a las más nuevas' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Más viejas' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Volver a las más nuevas' }));
    await vi.waitFor(() => expect(routed.callsTo(RUNS)).toHaveLength(4));
    expect(routed.callsTo(RUNS).map((call) => call.query)).toEqual([
      {},
      { status: 'infra_error' },
      { status: 'infra_error', cursor: NEXT },
      { status: 'infra_error' },
    ]);
  });

  it('filters by exercise and date when the filter is sent', async () => {
    const { user, routed } = renderRuns(
      [{ status: 200, json: BUSY_QUEUE }],
      [{ status: 200, json: FIRST_PAGE }],
    );
    await screen.findByRole('table', { name: 'Ejecuciones, de la más nueva a la más vieja' });
    await user.type(screen.getByLabelText('Ejercicio'), 'rust-01');
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-10-01' } });
    expect(routed.callsTo(RUNS)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    await vi.waitFor(() => expect(routed.callsTo(RUNS)).toHaveLength(2));
    expect(routed.callsTo(RUNS)[1]?.query).toEqual({ exercise: 'rust-01', since: '2026-10-01' });
  });
});
