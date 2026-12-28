import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  catalogFactory,
  curriculumFactory,
  exerciseFactory,
  overviewFactory,
  pointFactory,
  queueFactory,
  runFactory,
  runsBody,
  statsBody,
  workshopFactory,
  worldFactory,
} from '../model/usage.factory';
import ExercisesView from './ExercisesView';
import OverviewView from './OverviewView';
import { PeriodProvider } from './period-context';
import RateCell from './RateCell';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import RunsView from './RunsView';
import SeriesChart from './SeriesChart';
import { routeFetch } from './usage-fetch';

const OVERVIEW = '/api/admin/stats/overview';
const EXERCISES = '/api/admin/stats/exercises';
const QUEUE = '/api/admin/queue';
const RUNS = '/api/admin/runs';

// Every figure has its own number, so that no two of them can be swapped unnoticed.
const INTERVAL = {
  attempts: { passed: 21, failed: 22, compileError: 23, runtimeError: 24, timeout: 25 },
  operations: { infraError: 26, canceled: 27 },
  importedAttempts: 28,
  firstSolves: { server: 29, imported: 30 },
  newStudents: 31,
  imports: 32,
  studentsWhoRan: 33,
};
const OVERVIEW_BODY = statsBody(
  overviewFactory.build({
    accounts: [
      { role: 'admin', status: 'active', count: 1 },
      { role: 'admin', status: 'disabled', count: 2 },
      { role: 'admin', status: 'deleting', count: 3 },
      { role: 'student', status: 'active', count: 4 },
      { role: 'student', status: 'disabled', count: 5 },
      { role: 'student', status: 'deleting', count: 6 },
    ],
    resetStudents: 7,
    activeStudents: { lastDay: 8, lastWeek: 9, lastMonth: 10, never: 11 },
    invitations: { pending: 12, expired: 13, pendingAdmin: 14 },
    totals: INTERVAL,
    series: [
      pointFactory.build({
        start: '2026-10-01',
        attempts: { passed: 41, failed: 42, compileError: 43, runtimeError: 44, timeout: 45 },
        operations: { infraError: 46, canceled: 47 },
        importedAttempts: 48,
        firstSolves: { server: 49, imported: 50 },
        newStudents: 51,
        imports: 52,
        studentsWhoRan: 53,
      }),
    ],
  }),
);
const CURRICULUM_BODY = statsBody(
  curriculumFactory.build({
    catalogs: [
      catalogFactory.build({
        activeExercises: 100,
        studentsStarted: 40,
        studentsSolved: 30,
        solvedMedian: 12.5,
      }),
    ],
    exercises: [
      exerciseFactory.build({
        studentsStarted: 60,
        solved: { server: 31, imported: 32 },
        attempts: { passed: 33, failed: 34, compileError: 35, runtimeError: 36, timeout: 37 },
        operations: { infraError: 38, canceled: 39 },
        importedAttempts: 40,
        attemptsMedian: { solved: 2, unsolved: 3.5 },
        help: { assisted: 41, solutionSeen: 42, hintsRevealed: [] },
        prediction: { answered: 44, correct: 43, options: [] },
      }),
    ],
    worlds: [
      worldFactory.build({
        exercises: 51,
        solvedRows: 52,
        studentsWithSeals: 53,
        checkpoint: {
          answered: 9,
          passed: 5,
          options: [
            { option: 0, students: 2 },
            { option: 1, students: 7 },
          ],
        },
      }),
    ],
    workshops: [
      workshopFactory.build({
        studentsStarted: 60,
        codeSealed: 54,
        prediction: { answered: 56, correct: 55, options: [{ option: 2, students: 56 }] },
        stepsMarkedMedian: 5.5,
        objectivesObservedMedian: 6.5,
      }),
    ],
    route: {
      marks: [{ kind: 'favorite', itemKey: 'rust-100', students: 61 }],
      quiz: [
        {
          stepId: 'rust-first-session',
          answered: 62,
          options: [
            { option: 0, students: 60 },
            { option: 1, students: 2 },
          ],
        },
      ],
    },
  }),
);

function renderView(path: string, json: unknown) {
  const routed = routeFetch({ [path]: [{ status: 200, json }] });
  const View = path === OVERVIEW ? OverviewView : ExercisesView;
  renderWithFetch(
    <PeriodProvider>
      <View ownId={OLGA.id} />
    </PeriodProvider>,
    routed.fetch,
  );
}

async function firstRowOf(name: string): Promise<(string | null)[]> {
  const table = await screen.findByRole('table', { name });
  const row = within(table).getAllByRole('row')[1];
  return [...(row?.children ?? [])].map((cell) => cell.textContent);
}

beforeEach(() => signInAs());

describe('the figures of the overview', () => {
  it('puts each number under its own name', async () => {
    renderView(OVERVIEW, OVERVIEW_BODY);
    await screen.findByRole('heading', { name: 'En el período' });
    const shown = screen.getAllByRole('term').map((term) => {
      const [number] = /^\d+/.exec(term.nextElementSibling?.textContent ?? '') ?? [];
      return [term.textContent, Number(number)];
    });
    expect(shown).toEqual([
      ['Admin · Activa', 1],
      ['Admin · Deshabilitada', 2],
      ['Admin · Borrándose', 3],
      ['Alumno · Activa', 4],
      ['Alumno · Deshabilitada', 5],
      ['Alumno · Borrándose', 6],
      ['Hicieron «Borrar todo» alguna vez', 7],
      ['Activos en las últimas 24 horas', 8],
      ['Activos en los últimos 7 días', 9],
      ['Activos en los últimos 30 días', 10],
      ['Nunca tuvieron actividad', 11],
      ['Pendientes', 12],
      ['Vencidas', 13],
      ['De admin, pendientes', 14],
      ['Aprobado', 21],
      ['No pasó las pruebas', 22],
      ['No compiló', 23],
      ['Error al ejecutar', 24],
      ['Se pasó de tiempo', 25],
      ['Falla del sandbox', 26],
      ['Cancelado', 27],
      ['Importados', 28],
      ['Resueltos por primera vez, en el servidor', 29],
      ['Resueltos por primera vez, importados', 30],
      ['Alumnos nuevos', 31],
      ['Importaciones', 32],
      ['Alumnos que ejecutaron (en todo el período: no es la suma de los intervalos)', 33],
    ]);
  });

  it('puts each number of an interval in its own column', async () => {
    renderView(OVERVIEW, OVERVIEW_BODY);
    expect(await firstRowOf('La serie, por día')).toEqual(
      ['1/10/2026', 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53].map(String),
    );
  });
});

describe('the figures of the exercises', () => {
  it.each([
    ['Catálogos', ['Laboratorio · Rust', '100', '40', '30 de 40', '12,5', '12,5 de 100']],
    [
      'Ejercicios',
      [
        'rust-01',
        ...[60, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40].map(String),
        '2 · 3,5',
        '41 de 60',
        '42 de 60',
        '43 de 44',
        'Ver rust-01',
      ],
    ],
    [
      'Mundos de la campaña',
      [
        'rust-world-1',
        'Rust',
        'Inicial',
        '51',
        '52',
        '53',
        '5 de 9',
        'Opción 1 2 de 9Opción 2 7 de 9',
      ],
    ],
    [
      'Talleres de Sistemas',
      ['cache', 'Rust', '—', '60', '54 de 60', '55 de 56', 'Opción 3 56 de 56', '5,5', '6,5'],
    ],
    ['Recorrido', ['rust-100', 'Favorito', '61']],
    ['Preguntas del recorrido', ['rust-first-session', '62', 'Opción 1 60 de 62Opción 2 2 de 62']],
  ])('puts each number of «%s» in its own column', async (name, cells) => {
    renderView(EXERCISES, CURRICULUM_BODY);
    const shown = await firstRowOf(name);
    expect(shown.map((text) => text?.replace(/\s+/g, ' ').trim())).toEqual(cells);
  });
});

describe('the figures of the runs', () => {
  it('puts each number of the queue under its own name, and each datum of a run in its column', async () => {
    const queue = queueFactory.build();
    queue.data = {
      now: { queued: 1, running: 2, oldestQueuedSeconds: 61, maxWaiting: 33, slots: 5 },
      lastDay: {
        finished: 6,
        waitMs: { p50: 7000, p95: 8000 },
        durationMs: { p50: 9000, p95: 10000 },
        infraErrors: [{ reason: 'oom', runs: 11 }],
      },
    };
    const run = runFactory.build({
      status: 'runtime_error',
      reason: 'signal',
      executorPhase: 'run',
      exitCode: 137,
      truncated: true,
      compileMs: 1200,
      runMs: 3400,
      cancelRequested: false,
    });
    const routed = routeFetch({
      [QUEUE]: [{ status: 200, json: queue }],
      [RUNS]: [{ status: 200, json: runsBody([run]) }],
    });
    renderWithFetch(
      <PeriodProvider>
        <RunsView ownId={OLGA.id} />
      </PeriodProvider>,
      routed.fetch,
    );
    const row = await firstRowOf('Ejecuciones, de la más nueva a la más vieja');
    expect(row.slice(1, 11)).toEqual([
      'Caro Díaz',
      'rust-01',
      'Rust',
      'Error al ejecutar',
      'Terminó por una señal',
      'Ejecución',
      '137',
      'Sí',
      '1,2 s',
      '3,4 s',
    ]);
    expect(row.at(-1)).toBe('No');
    expect(await firstRowOf('Fallas del sandbox, por motivo')).toEqual(['Sin memoria', '11']);
    expect(
      screen
        .getAllByRole('term')
        .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
    ).toEqual([
      ['En cola', '1'],
      ['Corriendo', '2'],
      ['Espera más vieja', '1 min 1 s'],
      ['Tope de la cola', '33'],
      ['Lugares del sandbox', '5'],
      ['Terminadas', '6'],
      ['Espera hasta empezar (mediana · p95)', '7 s · 8 s'],
      ['Duración (mediana · p95)', '9 s · 10 s'],
    ]);
  });
});

describe('the drawings', () => {
  it('draws the bar of a rate from five answers on, up to its n', () => {
    const { rerender } = render(<RateCell numerator={3} n={4} label="Acierto" />);
    expect(screen.queryByRole('meter')).toBeNull();
    rerender(<RateCell numerator={3} n={5} label="Acierto" />);
    expect(screen.getByRole('meter')).toHaveAttribute('value', '3');
    expect(screen.getByRole('meter')).toHaveAttribute('max', '5');
  });

  it('stretches the bars of a chart over their own data', () => {
    render(
      <SeriesChart
        chart={{
          title: 'Alumnos que ejecutaron',
          labels: ['1/10', '2/10', '3/10'],
          series: [{ label: 'Alumnos', tone: 'neutral', values: [1, 2, 4] }],
        }}
        summary="Resumen"
      />,
    );
    const drawing = screen
      .getByRole('region', { name: 'Alumnos que ejecutaron' })
      .querySelector('path')
      ?.closest('svg');
    // Three slots of 60 and a scale that ends at 4.
    expect(drawing).toHaveAttribute('viewBox', '0 0 180 4');
    expect(drawing).toHaveAttribute('preserveAspectRatio', 'none');
  });
});
