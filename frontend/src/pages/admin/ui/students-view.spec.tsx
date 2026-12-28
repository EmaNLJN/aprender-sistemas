import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';
import { pageBody } from '../model/admin.factory';
import { statsBody, studentDetailFactory, studentRowFactory } from '../model/usage.factory';
import { PeriodProvider } from './period-context';
import { OLGA, renderWithFetch, signInAs } from './render-admin';
import StudentsView from './StudentsView';
import { deferred, routeFetch, type RoutedReply } from './usage-fetch';

const STUDENTS = '/api/admin/stats/students';
const DETAIL = '/api/admin/stats/students/12';
const ANA = studentRowFactory.build({
  id: 12,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  lastActivityAt: '2026-10-06T13:00:00.000Z',
  solved: { server: 3, imported: 1 },
  attempts: { lastWeek: 2, lastMonth: 7 },
});
const DANI = studentRowFactory.build({ id: 16, name: 'Dani Paz', email: 'dani@x.com' });

const USAGE: readonly RoutedReply[] = [
  { status: 200, json: statsBody(studentDetailFactory.build()) },
];

function renderStudents(students: readonly RoutedReply[], usage = USAGE) {
  const routed = routeFetch({
    [STUDENTS]: students,
    [DETAIL]: usage,
  });
  const user = renderWithFetch(
    <PeriodProvider>
      <StudentsView ownId={OLGA.id} />
    </PeriodProvider>,
    routed.fetch,
  );
  return { user, routed };
}

beforeEach(() => {
  signInAs();
});

describe('«Alumnos»', () => {
  it('lists 25 students at a time, with «Nunca» for whoever never practiced and the solved split', async () => {
    const { routed } = renderStudents([{ status: 200, json: pageBody([ANA, DANI]) }]);
    const table = await screen.findByRole('table', { name: 'Alumnos' });
    expect(routed.callsTo(STUDENTS)[0]?.query).toEqual({ page: '1', perPage: '25' });
    expect(within(table).getByRole('row', { name: /Dani Paz/ })).toHaveTextContent('Nunca');
    expect(within(table).getByRole('row', { name: /Ana Pérez/ })).toHaveTextContent(
      '3 en el servidor · 1 importado',
    );
  });

  it('asks nothing while typing and asks once when the search is sent', async () => {
    const { user, routed } = renderStudents([{ status: 200, json: pageBody([ANA]) }]);
    await screen.findByRole('table', { name: 'Alumnos' });
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'ana');
    expect(routed.callsTo(STUDENTS)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await vi.waitFor(() => expect(routed.callsTo(STUDENTS)).toHaveLength(2));
    expect(routed.callsTo(STUDENTS)[1]?.query).toEqual({ page: '1', perPage: '25', q: 'ana' });
  });

  it('orders by the oldest activity with the date already written, from the first page', async () => {
    const { user, routed } = renderStudents([{ status: 200, json: pageBody([DANI, ANA]) }]);
    await screen.findByRole('table', { name: 'Alumnos' });
    fireEvent.change(screen.getByLabelText('Sin actividad desde'), {
      target: { value: '2026-10-01' },
    });
    expect(routed.callsTo(STUDENTS)).toHaveLength(1);
    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'lastActivity');
    await vi.waitFor(() => expect(routed.callsTo(STUDENTS)).toHaveLength(2));
    expect(routed.callsTo(STUDENTS)[1]?.query).toEqual({
      page: '1',
      perPage: '25',
      inactiveSince: '2026-10-01',
      sort: 'lastActivity',
    });
  });

  it('offers only the orders of the API, none by a figure', async () => {
    renderStudents([{ status: 200, json: pageBody([ANA]) }]);
    await screen.findByRole('table', { name: 'Alumnos' });
    expect(
      within(screen.getByLabelText('Ordenar por'))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Nombre',
      'Última actividad, la más vieja primero',
      'Última actividad, la más reciente primero',
      'Alta, la más nueva primero',
    ]);
  });

  it('opens the usage in place, asking nothing before the click, and comes back as it was', async () => {
    const { user, routed } = renderStudents([
      { status: 200, json: pageBody([DANI], 1, 2, 30) },
      { status: 200, json: pageBody([ANA], 2, 2, 30) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Página 2 de 2 · 30 alumnos');
    expect(routed.callsTo(DETAIL)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Ver el uso de Ana Pérez' }));
    expect(screen.getByRole('heading', { name: 'Uso de Ana Pérez' })).toHaveFocus();
    expect(screen.queryByRole('table', { name: 'Alumnos' })).toBeNull();
    expect(routed.callsTo(DETAIL)).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Volver a Alumnos' }));
    expect(screen.getByRole('button', { name: 'Ver el uso de Ana Pérez' })).toHaveFocus();
    expect(screen.getByText('Página 2 de 2 · 30 alumnos')).toBeInTheDocument();
    expect(routed.callsTo(STUDENTS)).toHaveLength(2);
  });

  it('says when nothing matches and clears the filters', async () => {
    const { user, routed } = renderStudents([
      { status: 200, json: pageBody([]) },
      { status: 200, json: pageBody([ANA]) },
    ]);
    expect(
      await screen.findByText('No hay alumnos con esa búsqueda o ese filtro.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar los filtros' }));
    await vi.waitFor(() => expect(routed.callsTo(STUDENTS)).toHaveLength(2));
    expect(routed.callsTo(STUDENTS)[1]?.query).toEqual({ page: '1', perPage: '25' });
  });

  it('says why the list did not load and keeps what was written', async () => {
    const { user } = renderStudents([
      { status: 200, json: pageBody([ANA]) },
      {
        status: 422,
        json: {
          message: 'Hay datos que corregir.',
          code: 'validation_failed',
          errors: { inactiveSince: ['La fecha tiene que tener la forma AAAA-MM-DD.'] },
        },
      },
    ]);
    await screen.findByRole('table', { name: 'Alumnos' });
    const date = screen.getByLabelText('Sin actividad desde');
    fireEvent.change(date, { target: { value: '2026-10-01' } });
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La fecha tiene que tener la forma AAAA-MM-DD.',
    );
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
    expect(date).toHaveValue('2026-10-01');
    expect(screen.getByLabelText('Buscar por nombre o email')).toHaveValue('ana');
  });

  it('asks the list again after a 404 of the usage', async () => {
    const { user, routed } = renderStudents(
      [
        { status: 200, json: pageBody([ANA]) },
        { status: 200, json: pageBody([DANI]) },
      ],
      [{ status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } }],
    );
    await user.click(await screen.findByRole('button', { name: 'Ver el uso de Ana Pérez' }));
    await user.click(await screen.findByRole('button', { name: 'Volver' }));
    expect(await screen.findByRole('row', { name: /Dani Paz/ })).toBeInTheDocument();
    expect(routed.callsTo(STUDENTS)).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Alumnos' })).toHaveFocus();
  });

  it('does not open the usage of a page that is being replaced', async () => {
    const next = deferred<FakeReply>();
    const { user, routed } = renderStudents([
      { status: 200, json: pageBody([ANA], 1, 2, 30) },
      next.promise,
    ]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByRole('button', { name: 'Ver el uso de Ana Pérez' }));
    expect(screen.getByRole('button', { name: 'Ver el uso de Ana Pérez' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(routed.callsTo(DETAIL)).toHaveLength(0);
    next.resolve({ status: 200, json: pageBody([DANI], 2, 2, 30) });
    expect(await screen.findByRole('row', { name: /Dani Paz/ })).toBeInTheDocument();
  });
});
