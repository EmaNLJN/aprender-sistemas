import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import { adminUserBodyFactory, pageBody } from '../model/admin.factory';
import {
  exerciseRowFactory,
  statsBody,
  studentDetailFactory,
  studentRowFactory,
} from '../model/usage.factory';
import AccountUsage from './AccountUsage';
import { PeriodProvider } from './period-context';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import StudentsView from './StudentsView';
import { routeFetch } from './usage-fetch';

// Every figure and every date is different, so that no two of them can be swapped unnoticed.
const at = (day: number) => `2026-10-${String(day).padStart(2, '0')}T15:00:00.000Z`;
const shown = (day: number) => formatLocalDateTime(at(day));
const NONE = '—';

const DETAIL_BODY = statsBody(
  studentDetailFactory.build({
    account: adminUserBodyFactory.build({
      id: 12,
      name: 'Ana Pérez',
      email: 'ana@x.com',
      role: 'student',
      status: 'disabled',
      createdAt: at(28),
    }),
    progress: { epoch: 4, resetAt: at(1), lastActivityAt: at(2) },
    imports: [
      { importedAt: at(3), source: 'storage', epoch: 5 },
      { importedAt: at(4), source: 'export', epoch: 6 },
    ],
    solvedByCatalog: [
      { catalog: 'lab', language: 'rust', server: 11, imported: 12 },
      { catalog: 'quests', language: 'go', server: 13, imported: 14 },
    ],
    attempts: {
      inPeriod: {
        attempts: { passed: 21, failed: 22, compileError: 23, runtimeError: 24, timeout: 25 },
        operations: { infraError: 26, canceled: 27 },
        importedAttempts: 28,
      },
      total: {
        attempts: { passed: 31, failed: 32, compileError: 33, runtimeError: 34, timeout: 35 },
        operations: { infraError: 36, canceled: 37 },
        importedAttempts: 38,
      },
    },
    activity: [
      { start: '2026-10-01', attempts: 41 },
      { start: '2026-10-02', attempts: 42 },
    ],
    quota: {
      active: 2,
      lastMinute: 3,
      lastDay: 51,
      sandboxMs: 720_000,
      limits: { active: 4, perMinute: 10, perDay: 300, sandboxMinutes: 30 },
    },
    exercises: [
      exerciseRowFactory.build({
        exerciseId: 'rust-01',
        state: 'solved',
        solvedAt: at(5),
        serverSolvedAt: at(6),
        attemptCount: 61,
        lastAttemptAt: at(7),
        lastOutcome: 'passed',
        assisted: true,
        predictionAnswered: true,
        predictionCorrect: true,
        confidence: 'confident',
        reviewDueAt: at(8),
      }),
      exerciseRowFactory.build({
        exerciseId: 'rust-02',
        state: 'attempted',
        attemptCount: 62,
        lastAttemptAt: at(9),
        lastOutcome: 'legacy_error',
        solutionSeen: true,
        hintsRevealed: 3,
        predictionAnswered: true,
        confidence: 'again',
      }),
      exerciseRowFactory.build({
        exerciseId: 'go-01',
        state: 'started',
        hintsRevealed: 1,
        confidence: 'practice',
      }),
      exerciseRowFactory.build({ exerciseId: 'go-02', state: 'solved', solvedAt: at(10) }),
    ],
    campaign: {
      checkpoints: [
        { worldId: 'rust-world-1', answered: true, passed: true, passedAt: at(11) },
        { worldId: 'go-world-1', answered: false, passed: false, passedAt: null },
      ],
      sealedExercises: 71,
    },
    workshops: [
      {
        workshopId: 'cache',
        language: 'rust',
        codeSealed: false,
        predictionAnswered: true,
        predictionCorrect: true,
        stepsMarked: 72,
        objectivesObserved: 73,
      },
    ],
    route: { steps: 81, milestones: 82, favorites: 83, quizAnswered: 84 },
  }),
);

function rowsOf(name: string): (string | null)[][] {
  return within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent));
}

function figuresOf(title: string): (string | null | undefined)[][] {
  const block = screen.getByRole('heading', { name: title }).parentElement;
  return [...(block?.querySelectorAll('dl > div') ?? [])].map((item) => [
    item.querySelector('dt')?.textContent,
    item.querySelector('dd')?.firstChild?.textContent,
    item.querySelector('.usage-source')?.textContent,
  ]);
}

beforeEach(() => signInAs());

describe('the figures of an account', () => {
  it('puts each one in its place', async () => {
    const routed = routeFetch({
      '/api/admin/stats/students/12': [{ status: 200, json: DETAIL_BODY }],
    });
    renderWithFetch(
      <PeriodProvider>
        <AccountUsage
          ownId={OLGA.id}
          userId={12}
          name="Ana Pérez"
          backLabel="Volver a Alumnos"
          onBack={vi.fn()}
        />
      </PeriodProvider>,
      routed.fetch,
    );
    await screen.findByRole('heading', { name: 'Progreso' });

    expect(figuresOf('Cuenta')).toEqual([
      ['Nombre', 'Ana Pérez', undefined],
      ['Email', 'ana@x.com', undefined],
      ['Rol', 'Alumno', undefined],
      ['Estado', 'Deshabilitada', undefined],
    ]);
    expect(figuresOf('Progreso')).toEqual([['Última actividad', shown(2), 'Estado actual']]);
    expect(
      screen.getByText(`Hizo «Borrar todo» 3 veces; la última, el ${shown(1)}.`),
    ).toBeInTheDocument();
    expect(rowsOf('Importaciones')).toEqual([
      [shown(3), 'El navegador', '5'],
      [shown(4), 'Una copia exportada', '6'],
    ]);
    expect(rowsOf('Resueltos por catálogo')).toEqual([
      ['Laboratorio · Rust', '11', '12'],
      ['Campaña · Go', '13', '14'],
    ]);
    expect(rowsOf('Intentos')).toEqual([
      ['Aprobado', '21', '31'],
      ['No pasó las pruebas', '22', '32'],
      ['No compiló', '23', '33'],
      ['Error al ejecutar', '24', '34'],
      ['Se pasó de tiempo', '25', '35'],
      ['Falla del sandbox', '26', '36'],
      ['Cancelado', '27', '37'],
      ['Importados', '28', '38'],
    ]);
    expect(rowsOf('La actividad, por día')).toEqual([
      ['1/10/2026', '41'],
      ['2/10/2026', '42'],
    ]);
    expect(screen.getAllByRole('meter').map((meter) => meter.getAttribute('aria-label'))).toEqual([
      'Ejecuciones activas: 2 de 4',
      'Aceptadas en el último minuto: 3 de 10',
      'Aceptadas en las últimas 24 horas: 51 de 300',
      'Minutos de sandbox: 12 de 30',
    ]);
    expect(rowsOf('Ejercicios')).toEqual([
      [
        'rust-01',
        'Resuelto',
        `${shown(6)} · en el servidor`,
        '61',
        `${shown(7)} · Aprobado`,
        'Asistido',
        'Respondió y acertó',
        'Puedo explicarlo sin mirar',
        shown(8),
      ],
      [
        'rust-02',
        'Intentado',
        NONE,
        '62',
        `${shown(9)} · No se pudo ejecutar`,
        'Vio la solución · 3 pistas',
        'Respondió y no acertó',
        'Todavía me cuesta',
        NONE,
      ],
      [
        'go-01',
        'Empezado',
        NONE,
        '0',
        NONE,
        '1 pista',
        'No respondió',
        'Lo entiendo, quiero otra vuelta',
        NONE,
      ],
      [
        'go-02',
        'Resuelto',
        `${shown(10)} · importado`,
        '0',
        NONE,
        NONE,
        'No respondió',
        NONE,
        NONE,
      ],
    ]);
    expect(rowsOf('Campaña')).toEqual([
      ['rust-world-1', 'Respondió y acertó', shown(11)],
      ['go-world-1', 'No respondió', NONE],
    ]);
    expect(figuresOf('Sellos')).toEqual([['Ejercicios sellados', '71', 'Estado actual']]);
    expect(rowsOf('Talleres de Sistemas')).toEqual([
      ['cache', 'Rust', 'No', 'Respondió y acertó', '72', '73'],
    ]);
    expect(figuresOf('Recorrido')).toEqual([
      ['Pasos', '81', 'Estado actual'],
      ['Hitos', '82', 'Estado actual'],
      ['Favoritos', '83', 'Estado actual'],
      ['Preguntas respondidas', '84', 'Estado actual'],
    ]);
  });
});

describe('the figures of the list of students', () => {
  it('puts each one in its column', async () => {
    const students = [
      studentRowFactory.build({
        name: 'Ana Pérez',
        email: 'ana@x.com',
        status: 'disabled',
        lastActivityAt: at(12),
        solved: { server: 91, imported: 1 },
        attempts: { lastWeek: 92, lastMonth: 93 },
        lastAttemptAt: at(13),
      }),
      studentRowFactory.build({
        name: 'Dani Paz',
        email: 'dani@x.com',
        solved: { server: 0, imported: 2 },
      }),
    ];
    const routed = routeFetch({
      '/api/admin/stats/students': [{ status: 200, json: pageBody(students) }],
    });
    renderWithFetch(
      <PeriodProvider>
        <StudentsView ownId={OLGA.id} />
      </PeriodProvider>,
      routed.fetch,
    );
    await screen.findByRole('table', { name: 'Alumnos' });

    expect(rowsOf('Alumnos')).toEqual([
      [
        'Ana Pérez',
        'ana@x.com',
        'Deshabilitada',
        shown(12),
        '91 en el servidor · 1 importado',
        '92',
        '93',
        shown(13),
        'Ver el uso de Ana Pérez',
      ],
      [
        'Dani Paz',
        'dani@x.com',
        'Activa',
        'Nunca',
        '0 en el servidor · 2 importados',
        '0',
        '0',
        NONE,
        'Ver el uso de Dani Paz',
      ],
    ]);
  });
});
