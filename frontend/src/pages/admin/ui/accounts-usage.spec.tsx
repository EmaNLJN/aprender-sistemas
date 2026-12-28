import { screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUserBodyFactory, pageBody } from '../model/admin.factory';
import { overviewFactory, statsBody, studentDetailFactory } from '../model/usage.factory';
import AdminPage from './AdminPage';
import { OLGA, renderWithFetch, signInAs, stubDialogs } from './render-admin';
import { routeFetch, type RoutedReply } from './usage-fetch';

const USERS = '/api/admin/users';
const DETAIL = '/api/admin/stats/students/12';
const ACCOUNTS = 'Cuentas del taller, por nombre';
const OWN = adminUserBodyFactory.build({
  id: OLGA.id,
  name: OLGA.name,
  email: OLGA.email,
  role: 'admin',
});
const ANA = adminUserBodyFactory.build({ id: 12, name: 'Ana Pérez', email: 'ana@x.com' });
const LEAVING = adminUserBodyFactory.build({
  id: 14,
  name: 'Carla Díaz',
  email: 'carla@x.com',
  status: 'deleting',
});
const NOT_FOUND = { status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } };

function renderPage(users: readonly RoutedReply[], detail: readonly RoutedReply[]) {
  const routed = routeFetch({
    [USERS]: users,
    [DETAIL]: detail,
    '/api/admin/stats/overview': [{ status: 200, json: statsBody(overviewFactory.build()) }],
    '/api/admin/stats/students': [{ status: 200, json: pageBody([]) }],
    '/api/admin/invitations': [{ status: 200, json: pageBody([]) }],
  });
  const user = renderWithFetch(
    <AdminPage initialSection="accounts" onClose={vi.fn()} />,
    routed.fetch,
  );
  return { user, routed };
}

function detailBody() {
  return { status: 200, json: statsBody(studentDetailFactory.build()) };
}

beforeAll(stubDialogs);
beforeEach(() => {
  signInAs();
});

describe('the usage from «Cuentas»', () => {
  it('puts «Uso» before «Acciones» and offers the usage of every row but the one being deleted', async () => {
    renderPage([{ status: 200, json: pageBody([OWN, ANA, LEAVING]) }], [detailBody()]);
    const table = await screen.findByRole('table', { name: ACCOUNTS });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
        .slice(-2),
    ).toEqual(['Uso', 'Acciones']);
    expect(screen.getByRole('button', { name: 'Ver el uso de Olga Ruiz' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver el uso de Carla Díaz' })).toBeNull();
    const group = screen.getByRole('group', { name: 'Acciones sobre Ana Pérez' });
    expect(within(group).getAllByRole('button')).toHaveLength(3);
    expect(within(group).queryByRole('button', { name: /Ver el uso/ })).toBeNull();
  });

  it('opens the usage in place of the list and comes back to the list as it was', async () => {
    const { user, routed } = renderPage(
      [
        { status: 200, json: pageBody([OWN], 1, 2, 30) },
        { status: 200, json: pageBody([ANA], 2, 2, 30) },
      ],
      [detailBody()],
    );
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Página 2 de 2 · 30 cuentas');
    expect(routed.callsTo(DETAIL)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Ver el uso de Ana Pérez' }));
    expect(screen.getByRole('heading', { name: 'Uso de Ana Pérez' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Cuentas' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('table', { name: ACCOUNTS })).toBeNull();
    expect(routed.callsTo(DETAIL)).toHaveLength(1);
    expect(routed.callsTo('/api/admin/users/12')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Volver a Cuentas' }));
    expect(screen.getByRole('button', { name: 'Ver el uso de Ana Pérez' })).toHaveFocus();
    expect(screen.getByText('Página 2 de 2 · 30 cuentas')).toBeInTheDocument();
    expect(routed.callsTo(USERS)).toHaveLength(2);
  });

  it('asks the list again after a 404 of the usage', async () => {
    const { user, routed } = renderPage([{ status: 200, json: pageBody([OWN, ANA]) }], [NOT_FOUND]);
    await user.click(await screen.findByRole('button', { name: 'Ver el uso de Ana Pérez' }));
    expect(
      await screen.findByText('Esa cuenta ya no existe o se está borrando.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver' }));
    await vi.waitFor(() => expect(routed.callsTo(USERS)).toHaveLength(2));
    expect(await screen.findByRole('table', { name: ACCOUNTS })).toBeInTheDocument();
  });

  it('drops the usage when the section changes', async () => {
    const { user } = renderPage([{ status: 200, json: pageBody([OWN, ANA]) }], [detailBody()]);
    await user.click(await screen.findByRole('button', { name: 'Ver el uso de Ana Pérez' }));
    await user.click(screen.getByRole('button', { name: 'Invitaciones' }));
    await user.click(screen.getByRole('button', { name: 'Cuentas' }));
    expect(await screen.findByRole('table', { name: ACCOUNTS })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Uso de Ana Pérez' })).toBeNull();
  });
});

describe('«Alumnos» in «Uso del taller»', () => {
  it('comes third among the views and lists the students', async () => {
    const { user, routed } = renderPage([{ status: 200, json: pageBody([OWN]) }], [detailBody()]);
    await user.click(screen.getByRole('button', { name: 'Uso del taller' }));
    const views = screen.getByRole('group', { name: 'Vistas de Uso del taller' });
    expect(
      within(views)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Resumen', 'Ejercicios', 'Alumnos', 'Ejecuciones']);
    await user.click(within(views).getByRole('button', { name: 'Alumnos' }));
    expect(
      await screen.findByText('No hay alumnos con esa búsqueda o ese filtro.'),
    ).toBeInTheDocument();
    expect(routed.callsTo('/api/admin/stats/students')).toHaveLength(1);
  });
});
