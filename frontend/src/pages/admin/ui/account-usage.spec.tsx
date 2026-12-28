import { act, fireEvent, screen, within } from '@testing-library/react';
import { accessRequests } from '../../../features/sign-in';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exerciseRowFactory,
  runFactory,
  runsBody,
  statsBody,
  studentDetailFactory,
} from '../model/usage.factory';
import AccountUsage from './AccountUsage';
import { PeriodProvider } from './period-context';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import { routeFetch, type RoutedReply } from './usage-fetch';

const DETAIL = '/api/admin/stats/students/12';
const RUNS = '/api/admin/runs';
const NO_OUTCOMES = { passed: 0, failed: 0, compileError: 0, runtimeError: 0, timeout: 0 };
const BODY = statsBody(
  studentDetailFactory.build({
    progress: {
      epoch: 3,
      resetAt: '2026-10-03T15:00:00.000Z',
      lastActivityAt: '2026-10-06T13:00:00.000Z',
    },
    imports: [{ importedAt: '2026-10-02T12:00:00.000Z', source: 'storage', epoch: 1 }],
    solvedByCatalog: [{ catalog: 'lab', language: 'rust', server: 3, imported: 1 }],
    attempts: {
      inPeriod: {
        attempts: { ...NO_OUTCOMES, passed: 1, failed: 2 },
        operations: { infraError: 0, canceled: 0 },
        importedAttempts: 0,
      },
      total: {
        attempts: { ...NO_OUTCOMES, passed: 4, failed: 3 },
        operations: { infraError: 1, canceled: 0 },
        importedAttempts: 2,
      },
    },
    activity: [
      { start: '2026-10-01', attempts: 2 },
      { start: '2026-10-02', attempts: 1 },
    ],
    quota: { active: 0, lastMinute: 1, lastDay: 4, sandboxMs: 90000 },
    exercises: [
      exerciseRowFactory.build({
        exerciseId: 'rust-01',
        state: 'solved',
        solvedAt: '2026-10-03T15:00:00.000Z',
        serverSolvedAt: '2026-10-03T15:00:00.000Z',
        attemptCount: 2,
      }),
      exerciseRowFactory.build({
        exerciseId: 'rust-02',
        state: 'attempted',
        attemptCount: 3,
        predictionAnswered: true,
        predictionCorrect: false,
        lastOutcome: 'compile_error',
        lastAttemptAt: '2026-10-06T13:00:00.000Z',
      }),
    ],
    campaign: {
      checkpoints: [
        {
          worldId: 'rust-world-1',
          answered: true,
          passed: true,
          passedAt: '2026-10-04T12:00:00.000Z',
        },
      ],
      sealedExercises: 2,
    },
    workshops: [
      {
        workshopId: 'cache',
        language: 'rust',
        codeSealed: true,
        predictionAnswered: true,
        predictionCorrect: false,
        stepsMarked: 2,
        objectivesObserved: 1,
      },
    ],
    route: { steps: 3, milestones: 1, favorites: 2, quizAnswered: 4 },
  }),
);

function renderUsage(detail: readonly RoutedReply[], runs: readonly RoutedReply[] = []) {
  const onBack = vi.fn();
  const routed = routeFetch({ [DETAIL]: detail, [RUNS]: runs });
  const user = renderWithFetch(
    <PeriodProvider>
      <AccountUsage
        ownId={OLGA.id}
        userId={12}
        name="Ana Pérez"
        backLabel="Volver a Alumnos"
        onBack={onBack}
      />
    </PeriodProvider>,
    routed.fetch,
  );
  return { user, routed, onBack };
}

function figure(label: string): HTMLElement {
  const item = screen.getByText(label, { selector: 'dt' }).closest('div');
  if (item === null) throw new Error(`no figure for ${label}`);
  return item;
}

beforeEach(() => {
  signInAs();
});

describe('the usage of an account', () => {
  it('asks once for its detail, focuses its title and says the query is logged', async () => {
    const { routed } = renderUsage([{ status: 200, json: BODY }]);
    expect(screen.getByRole('heading', { name: 'Uso de Ana Pérez' })).toHaveFocus();
    expect(
      screen.getByText(
        'Esta consulta queda registrada: el taller anota qué admin miró el uso de cada cuenta.',
      ),
    ).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'Progreso' });
    expect(routed.callsTo(DETAIL)).toHaveLength(1);
    expect(routed.calls.map((call) => call.path)).toEqual([DETAIL]);
  });

  it('shows the account, its progress, its imports, its solved split, its attempts, its quota and its activity', async () => {
    renderUsage([{ status: 200, json: BODY }]);
    await screen.findByRole('heading', { name: 'Progreso' });
    expect(figure('Email')).toHaveTextContent('ana@x.com');
    expect(figure('Rol')).toHaveTextContent('Alumno');
    expect(screen.getByText(/^Hizo «Borrar todo» 2 veces; la última, el /)).toBeInTheDocument();
    const imports = screen.getByRole('table', { name: 'Importaciones' });
    expect(
      within(imports)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['El navegador', '1']);
    const solved = screen.getByRole('table', { name: 'Resueltos por catálogo' });
    expect(
      within(solved)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['3', '1']);
    const attempts = screen.getByRole('table', { name: 'Intentos' });
    const failed = within(attempts).getByRole('row', { name: /No pasó las pruebas/ });
    expect(
      within(failed)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['2', '3']);
    expect(
      screen.getByRole('meter', { name: 'Minutos de sandbox: 1,5 de 30' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('meter', { name: 'Aceptadas en las últimas 24 horas: 4 de 300' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Actividad', { selector: 'figcaption' })).toBeInTheDocument();
    expect(
      screen.getByText('En el período hubo 3 intentos; el día con más fue el 1/10, con 2.'),
    ).toBeInTheDocument();
    expect(figure('Preguntas respondidas')).toHaveTextContent('4');
  });

  it('shows flags but no option nor spread, and filters the unsolved exercises in the client', async () => {
    const { user, routed } = renderUsage([{ status: 200, json: BODY }]);
    const grid = await screen.findByRole('table', { name: 'Ejercicios' });
    const attempted = within(grid).getByRole('row', { name: /rust-02/ });
    expect(attempted).toHaveTextContent('Respondió y no acertó');
    expect(attempted).toHaveTextContent('No compiló');
    const campaign = screen.getByRole('table', { name: 'Campaña' });
    expect(campaign).toHaveTextContent('Respondió y acertó');
    expect(screen.queryAllByRole('list', { name: /^Opciones/ })).toEqual([]);
    expect(screen.queryByText(/Opción \d/)).toBeNull();
    await user.selectOptions(screen.getByLabelText('Mostrar'), 'unsolved');
    expect(within(grid).queryByRole('row', { name: /rust-01/ })).toBeNull();
    expect(within(grid).getByRole('row', { name: /rust-02/ })).toBeInTheDocument();
    expect(routed.callsTo(DETAIL)).toHaveLength(1);
  });

  it('asks exactly once more when another period is applied', async () => {
    const { user, routed } = renderUsage([{ status: 200, json: BODY }]);
    await screen.findByRole('heading', { name: 'Progreso' });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-05' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await vi.waitFor(() => expect(routed.callsTo(DETAIL)).toHaveLength(2));
    expect(routed.callsTo(DETAIL)[1]?.query).toEqual({
      from: '2026-10-01',
      to: '2026-10-05',
      granularity: 'day',
    });
  });

  it('shows its runs inside the detail only when asked', async () => {
    const { user, routed } = renderUsage(
      [{ status: 200, json: BODY }],
      [
        {
          status: 200,
          json: runsBody([runFactory.build({ account: { id: 12, name: 'Ana Pérez' } })]),
        },
      ],
    );
    await screen.findByRole('heading', { name: 'Progreso' });
    expect(routed.callsTo(RUNS)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Ver sus ejecuciones' }));
    expect(
      await screen.findByRole('table', { name: 'Sus ejecuciones de los últimos 14 días' }),
    ).toBeInTheDocument();
    expect(routed.callsTo(RUNS)).toHaveLength(1);
    expect(routed.callsTo(RUNS)[0]?.query).toEqual({ user: '12' });
    expect(screen.getByRole('heading', { name: 'Uso de Ana Pérez' })).toBeInTheDocument();
  });

  it('explains an account that is being deleted and goes back asking for the list again', async () => {
    const { user, onBack } = renderUsage([
      { status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } },
    ]);
    expect(
      await screen.findByText('Esa cuenta ya no existe o se está borrando.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Período' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Volver' }));
    expect(onBack).toHaveBeenCalledWith(true);
  });

  it('goes back to its list without asking it again', async () => {
    const { user, onBack } = renderUsage([{ status: 200, json: BODY }]);
    await user.click(screen.getByRole('button', { name: 'Volver a Alumnos' }));
    expect(onBack).toHaveBeenCalledWith(false);
  });

  it('says that the period had no attempts instead of drawing an empty chart', async () => {
    renderUsage([
      {
        status: 200,
        json: statsBody(
          studentDetailFactory.build({ activity: [{ start: '2026-10-01', attempts: 0 }] }),
        ),
      },
    ]);
    expect(await screen.findByText('En el período no hubo intentos.')).toBeInTheDocument();
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.queryByRole('table', { name: 'La actividad, por día' })).toBeNull();
    expect(screen.getByText('Nunca hizo «Borrar todo».')).toBeInTheDocument();
    expect(figure('Última actividad')).toHaveTextContent('Nunca');
  });

  it('keeps the usage where it was after the session ends, and asks again only by hand', async () => {
    const { user, routed } = renderUsage([
      { status: 401, json: { message: 'Tu sesión venció.', code: 'unauthenticated' } },
      { status: 200, json: BODY },
    ]);
    await vi.waitFor(() => expect(accessRequests.current()).not.toBeNull());
    await act(async () => accessRequests.finish(OLGA));
    const retry = await screen.findByRole('button', { name: 'Reintentar' });
    expect(screen.getByText('No pudimos cargar el uso de esta cuenta.')).toBeInTheDocument();
    expect(routed.callsTo(DETAIL)).toHaveLength(1);
    await user.click(retry);
    await screen.findByRole('heading', { name: 'Progreso' });
    expect(routed.callsTo(DETAIL)).toHaveLength(2);
  });

  it('names its catalogs, its worlds and its workshops', async () => {
    renderUsage([{ status: 200, json: BODY }]);
    const solved = await screen.findByRole('table', { name: 'Resueltos por catálogo' });
    expect(within(solved).getByRole('rowheader')).toHaveTextContent('Laboratorio · Rust');
    const workshops = screen.getByRole('table', { name: 'Talleres de Sistemas' });
    expect(
      within(workshops)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Rust', 'Sí', 'Respondió y no acertó', '2', '1']);
  });

  it('says so when the account has no runs left', async () => {
    const { user } = renderUsage(
      [{ status: 200, json: BODY }],
      [{ status: 200, json: runsBody([]) }],
    );
    await screen.findByRole('heading', { name: 'Progreso' });
    await user.click(screen.getByRole('button', { name: 'Ver sus ejecuciones' }));
    expect(
      await screen.findByText('No tiene ejecuciones en los últimos 14 días.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Sus ejecuciones de los últimos 14 días' }),
    ).toHaveFocus();
  });

  it('asks for its runs again only by hand after the session ends', async () => {
    const { user, routed } = renderUsage(
      [{ status: 200, json: BODY }],
      [
        { status: 401, json: { message: 'Tu sesión venció.', code: 'unauthenticated' } },
        { status: 200, json: runsBody([]) },
      ],
    );
    await screen.findByRole('heading', { name: 'Progreso' });
    await user.click(screen.getByRole('button', { name: 'Ver sus ejecuciones' }));
    await vi.waitFor(() => expect(accessRequests.current()).not.toBeNull());
    await act(async () => accessRequests.finish(OLGA));
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await screen.findByText('No tiene ejecuciones en los últimos 14 días.');
    expect(routed.callsTo(RUNS)).toHaveLength(2);
  });

  it('says that the account is gone when its runs find out first', async () => {
    const { user, onBack } = renderUsage(
      [{ status: 200, json: BODY }],
      [{ status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } }],
    );
    await screen.findByRole('heading', { name: 'Progreso' });
    await user.click(screen.getByRole('button', { name: 'Ver sus ejecuciones' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esa cuenta ya no existe o se está borrando.',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Volver' }));
    expect(onBack).toHaveBeenCalledWith(true);
  });

  it('asks the list again from either button when the account is gone', async () => {
    const { user, onBack } = renderUsage([
      { status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } },
    ]);
    await screen.findByText('Esa cuenta ya no existe o se está borrando.');
    await user.click(screen.getByRole('button', { name: 'Volver a Alumnos' }));
    expect(onBack).toHaveBeenCalledWith(true);
  });

  it('keeps the filter of the exercises after a failure', async () => {
    const { user } = renderUsage([
      { status: 200, json: BODY },
      { status: 503, json: { message: 'Tardó demasiado.', code: 'stats_timeout' } },
      { status: 200, json: BODY },
    ]);
    await user.selectOptions(await screen.findByLabelText('Mostrar'), 'unsolved');
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-05' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByLabelText('Mostrar')).toHaveValue('unsolved');
  });
});
