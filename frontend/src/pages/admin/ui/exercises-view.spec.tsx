import { screen, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';
import type { TitleSource } from '../model/content-titles';
import {
  catalogFactory,
  curriculumFactory,
  exerciseFactory,
  statsBody,
  worldFactory,
} from '../model/usage.factory';
import { ContentTitlesProvider } from './content-titles-context';
import ExercisesView from './ExercisesView';
import { PeriodProvider } from './period-context';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import { deferred, routeFetch } from './usage-fetch';

const EXERCISES = '/api/admin/stats/exercises';
const NO_OUTCOMES = { passed: 0, failed: 0, compileError: 0, runtimeError: 0, timeout: 0 };
const SOURCE: TitleSource = {
  essentials: {},
  lab: {
    rust: [
      {
        id: 'rust-01',
        title: 'La energía del reactor',
        tests: [{ id: 't1', label: 'Tres celdas' }],
        prediction: { options: ['Devuelve 21 siempre', 'No compila', 'Ignora el punto y coma'] },
      },
      {
        id: 'rust-02',
        title: 'Repará el contador inmutable',
        tests: [],
        prediction: { options: ['A', 'B', 'C'] },
      },
    ],
  },
  quests: {},
  cores: {},
  campaign: {
    rust: [
      {
        id: 'rust-world-1',
        title: 'Estación del robot',
        checkpoint: { options: ['Al recibir', 'Después de confirmar', 'Antes de calcular'] },
      },
    ],
  },
  workshops: {},
  guide: { resources: [], tracks: {} },
};
const BODY = statsBody(
  curriculumFactory.build({
    catalogs: [
      catalogFactory.build({
        catalog: 'lab',
        activeExercises: 100,
        studentsStarted: 6,
        studentsSolved: 4,
        solvedMedian: 1.5,
      }),
      catalogFactory.build({ catalog: 'essentials', activeExercises: 5 }),
    ],
    exercises: [
      exerciseFactory.build({
        exerciseId: 'rust-01',
        studentsStarted: 3,
        solved: { server: 1, imported: 1 },
        attempts: { ...NO_OUTCOMES, passed: 3, failed: 4 },
        prediction: {
          answered: 3,
          correct: 2,
          options: [
            { option: 0, students: 2 },
            { option: 1, students: 1 },
          ],
        },
        tests: [{ testKey: 't1', verdicts: 8, fail: 4, missing: 1 }],
      }),
      exerciseFactory.build({ exerciseId: 'rust-02' }),
      exerciseFactory.build({
        exerciseId: 'rust-999',
        retired: true,
        studentsStarted: 4,
        solved: { server: 1, imported: 0 },
        attempts: { ...NO_OUTCOMES, failed: 1 },
      }),
    ],
    worlds: [
      worldFactory.build({
        checkpoint: {
          answered: 6,
          passed: 3,
          options: [
            { option: 0, students: 3 },
            { option: 2, students: 3 },
          ],
        },
      }),
    ],
  }),
);
const EMPTY = statsBody(
  curriculumFactory.build({
    catalogs: [catalogFactory.build()],
    exercises: [exerciseFactory.build()],
  }),
);

function renderExercises(...bodies: unknown[]) {
  const answers = bodies.length === 0 ? [BODY] : bodies;
  const routed = routeFetch({ [EXERCISES]: answers.map((json) => ({ status: 200, json })) });
  const user = renderWithFetch(
    <ContentTitlesProvider source={() => SOURCE}>
      <PeriodProvider>
        <ExercisesView ownId={OLGA.id} />
      </PeriodProvider>
    </ContentTitlesProvider>,
    routed.fetch,
  );
  return { user, routed };
}

beforeEach(() => {
  signInAs();
});

describe('«Ejercicios»', () => {
  it('asks once per filter change with the period in force, and offers the catalogs of the answer', async () => {
    const { user, routed } = renderExercises();
    await screen.findByRole('table', { name: 'Ejercicios' });
    expect(
      within(screen.getByLabelText('Catálogo'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Todos', 'Laboratorio', 'Esenciales']);
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await vi.waitFor(() => expect(routed.callsTo(EXERCISES)).toHaveLength(2));
    await user.selectOptions(screen.getByLabelText('Catálogo'), 'lab');
    await vi.waitFor(() => expect(routed.callsTo(EXERCISES)).toHaveLength(3));
    await user.selectOptions(screen.getByLabelText('Lenguaje'), 'rust');
    await vi.waitFor(() => expect(routed.callsTo(EXERCISES)).toHaveLength(4));
    const period = { from: '2026-10-01', to: '2026-10-07', granularity: 'day' };
    expect(routed.callsTo(EXERCISES).map((call) => call.query)).toEqual([
      {},
      period,
      { ...period, catalog: 'lab' },
      { ...period, catalog: 'lab', language: 'rust' },
    ]);
  });

  it('keeps offering every catalog after an answer that only brings the chosen one', async () => {
    const { user } = renderExercises(BODY, EMPTY);
    await screen.findByRole('table', { name: 'Ejercicios' });
    await user.selectOptions(screen.getByLabelText('Catálogo'), 'lab');
    await screen.findAllByText(/^Filtrada por catálogo/);
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Ejercicios' })).toHaveAttribute(
        'aria-busy',
        'false',
      ),
    );
    expect(
      within(screen.getByLabelText('Catálogo'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Todos', 'Laboratorio', 'Esenciales']);
  });

  it('orders the exercises in the client, with the ones nobody started last', async () => {
    const { user, routed } = renderExercises();
    const table = await screen.findByRole('table', { name: 'Ejercicios' });
    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'least-solved');
    // rust-01 2/3; rust-02 nobody; rust-999 1/4
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'rust-999 Retirado',
      'La energía del reactor (rust-01)',
      'Repará el contador inmutable (rust-02)',
    ]);
    expect(routed.callsTo(EXERCISES)).toHaveLength(1);
  });

  it('marks a small sample and shows «—» where nobody answered', async () => {
    renderExercises();
    const table = await screen.findByRole('table', { name: 'Ejercicios' });
    const first = within(table).getByRole('row', { name: /La energía del reactor/ });
    expect(first).toHaveTextContent('2 de 3');
    expect(first).toHaveTextContent('Muestra chica');
    const second = within(table).getByRole('row', { name: /Repará el contador/ });
    expect(within(second).getAllByRole('img', { name: 'sin datos' }).length).toBeGreaterThan(0);
  });

  it('opens the detail of an exercise in place, without asking, and gives the focus back', async () => {
    const { user, routed } = renderExercises();
    await screen.findByRole('table', { name: 'Ejercicios' });
    await user.click(screen.getByRole('button', { name: 'Ver La energía del reactor (rust-01)' }));
    expect(screen.getByRole('heading', { name: 'La energía del reactor (rust-01)' })).toHaveFocus();
    expect(
      screen.getAllByText('Del 1/10/2026 al 7/10/2026, en la hora de Buenos Aires.').at(-1),
    ).toBeVisible();
    expect(screen.queryByRole('table', { name: 'Ejercicios' })).toBeNull();
    const tests = screen.getByRole('table', { name: 'Pruebas' });
    const row = within(tests).getByRole('row', { name: /Tres celdas/ });
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['8', '4', '1']);
    expect(
      screen.getByText('3 respuestas. Menos de 5 respuestas: no mostramos cómo se reparten.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver a Ejercicios' }));
    expect(
      screen.getByRole('button', { name: 'Ver La energía del reactor (rust-01)' }),
    ).toHaveFocus();
    expect(routed.callsTo(EXERCISES)).toHaveLength(1);
  });

  it('shows a spread of five or more answers with the texts of the content', async () => {
    renderExercises();
    const list = await screen.findByRole('list', {
      name: 'Opciones del checkpoint de Estación del robot',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Al recibir 3 de 6');
    expect(items[1]).toHaveTextContent('Antes de calcular 3 de 6');
  });

  it('says which filters change each table', async () => {
    const { user } = renderExercises();
    await screen.findByRole('table', { name: 'Ejercicios' });
    await user.selectOptions(screen.getByLabelText('Lenguaje'), 'go');
    expect(
      await screen.findAllByText('Filtrada por lenguaje. Fuente: Estado actual.'),
    ).toHaveLength(3);
    expect(
      screen.getAllByText('Los filtros elegidos no cambian esta tabla. Fuente: Estado actual.'),
    ).toHaveLength(2);
  });

  it('does not open a detail while its figures are being updated', async () => {
    const next = deferred<FakeReply>();
    const routed = routeFetch({ [EXERCISES]: [{ status: 200, json: BODY }, next.promise] });
    const user = renderWithFetch(
      <ContentTitlesProvider source={() => SOURCE}>
        <PeriodProvider>
          <ExercisesView ownId={OLGA.id} />
        </PeriodProvider>
      </ContentTitlesProvider>,
      routed.fetch,
    );
    await screen.findByRole('table', { name: 'Ejercicios' });
    await user.selectOptions(screen.getByLabelText('Lenguaje'), 'go');
    const open = screen.getByRole('button', { name: 'Ver La energía del reactor (rust-01)' });
    expect(open).toHaveAttribute('aria-disabled', 'true');
    await user.click(open);
    expect(screen.getByRole('table', { name: 'Ejercicios' })).toBeInTheDocument();
    expect(screen.queryByText(/^Filtrada por/)).toBeNull();
    next.resolve({ status: 200, json: BODY });
    expect(await screen.findAllByText(/^Filtrada por lenguaje/)).toHaveLength(4);
  });

  it('moves the focus to the title when «Reintentar» goes away', async () => {
    const routed = routeFetch({
      [EXERCISES]: [
        { status: 500, json: { message: 'Algo salió mal.', code: 'server_error' } },
        { status: 200, json: BODY },
      ],
    });
    const user = renderWithFetch(
      <PeriodProvider>
        <ExercisesView ownId={OLGA.id} />
      </PeriodProvider>,
      routed.fetch,
    );
    (await screen.findByRole('button', { name: 'Reintentar' })).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('table', { name: 'Ejercicios' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ejercicios', level: 3 })).toHaveFocus();
    expect(routed.callsTo(EXERCISES)).toHaveLength(2);
  });

  it('tells the part of a catalog without a level from the ones that have it', async () => {
    renderExercises(
      statsBody(
        curriculumFactory.build({
          catalogs: [
            catalogFactory.build({ catalog: 'lab', level: null }),
            catalogFactory.build({ catalog: 'lab', level: 'beginner' }),
            catalogFactory.build({ catalog: 'cores', level: null }),
          ],
        }),
      ),
    );
    const table = await screen.findByRole('table', { name: 'Catálogos' });
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Laboratorio · Rust · sin nivel',
      'Laboratorio · Rust · Inicial',
      'Sistemas · Rust',
    ]);
  });

  it('tells apart the marks of the route that share a title', async () => {
    renderExercises(
      statsBody(
        curriculumFactory.build({
          route: {
            marks: [
              { kind: 'milestone', itemKey: 'rust-memory', students: 2 },
              { kind: 'milestone', itemKey: 'go-memory', students: 9 },
            ],
            quiz: [],
          },
        }),
      ),
    );
    const table = await screen.findByRole('table', { name: 'Recorrido' });
    expect(
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => [...row.children].map((cell) => cell.textContent)),
    ).toEqual([
      ['Un lugar para guardar cosas (rust-memory)', 'Hito', '2'],
      ['Un lugar para guardar cosas (go-memory)', 'Hito', '9'],
    ]);
  });

  it('does not say that nobody tried anything when it is the filter that leaves it empty', async () => {
    const { user } = renderExercises(BODY, EMPTY);
    await screen.findByRole('table', { name: 'Ejercicios' });
    await user.selectOptions(screen.getByLabelText('Catálogo'), 'lab');
    expect(
      await screen.findByText('No hay intentos en este período con esos filtros.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Todavía no hay intentos/)).toBeNull();
  });

  it('explains a period without attempts', async () => {
    renderExercises(EMPTY);
    expect(
      await screen.findByText(
        'Todavía no hay intentos en este período. Se registran cuando el laboratorio ejecuta en el servidor y el progreso se sincroniza con la cuenta.',
      ),
    ).toBeInTheDocument();
  });
});
