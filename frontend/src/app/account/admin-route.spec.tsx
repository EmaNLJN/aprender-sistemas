import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../entities/session';
import { ApiClientContext, createApiClient } from '../../shared/api/http';
import { createFakeFetch } from '../../shared/api/http/fake-fetch';
import AdminRoute from './AdminRoute';

vi.mock('../../shared/lib/reload-document', async (original) => ({
  ...(await original<typeof import('../../shared/lib/reload-document')>()),
  reloadDocument: vi.fn(),
}));

const OLGA: PublishedUser = {
  id: 1,
  name: 'Olga Ruiz',
  email: 'olga@x.com',
  role: 'admin',
  privacyAccepted: true,
};
const PAGE = { data: [], meta: { page: 1, perPage: 25, total: 0, lastPage: 1 } };

beforeEach(() => {
  sessionStore.setState({
    status: 'signed-in',
    user: OLGA,
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
});

function renderRoute(loadPage?: ComponentProps<typeof AdminRoute>['loadPage']) {
  const onClose = vi.fn();
  const fake = createFakeFetch([{ status: 200, json: PAGE }]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  render(
    <ApiClientContext value={client}>
      <AdminRoute onClose={onClose} withoutRole={<h1>Mi recorrido</h1>} loadPage={loadPage} />
    </ApiClientContext>,
  );
  return { onClose, user: userEvent.setup() };
}

describe('the administration on its route', () => {
  it('opens on «Cuentas» and hands «Cerrar» to who drew it', async () => {
    const { onClose, user } = renderRoute();

    expect(await screen.findByRole('button', { name: 'Cuentas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows the route instead when the account on screen stops being an admin', async () => {
    renderRoute();
    await screen.findByRole('region', { name: 'Administración' });

    act(() => sessionStore.setState({ user: { ...OLGA, role: 'student' } }));

    expect(screen.queryByRole('region', { name: 'Administración' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Mi recorrido' })).toBeVisible();
  });

  it('draws the page at once when its code is already there', async () => {
    renderRoute();
    await screen.findByRole('region', { name: 'Administración' });
    cleanup();

    renderRoute(() => Promise.reject(new Error('not needed')));

    expect(screen.getByRole('region', { name: 'Administración' })).toBeInTheDocument();
  });
});

describe('the code of the administration', () => {
  // A fresh copy of the modules: the one of the tests above already has the code.
  async function renderFresh(role: PublishedUser['role']) {
    vi.resetModules();
    const session = await import('../../entities/session');
    const { default: FreshRoute } = await import('./AdminRoute');
    const reload = await import('../../shared/lib/reload-document');
    session.sessionStore.setState({ status: 'signed-in', user: { ...OLGA, role } });
    const loadPage = vi.fn(() => Promise.reject(new Error('gone')));
    render(
      <FreshRoute onClose={vi.fn()} withoutRole={<h1>Mi recorrido</h1>} loadPage={loadPage} />,
    );
    return { loadPage, reloadDocument: reload.reloadDocument };
  }

  it('is not asked for by an account without the role', async () => {
    const { loadPage } = await renderFresh('student');
    expect(screen.getByRole('heading', { name: 'Mi recorrido' })).toBeVisible();
    expect(loadPage).not.toHaveBeenCalled();
  });

  it('says so and offers to reload when it does not arrive', async () => {
    const { loadPage, reloadDocument } = await renderFresh('admin');
    expect(screen.getByRole('status')).toHaveTextContent('Cargando la administración…');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'No pudimos abrir la administración. Revisá tu conexión y recargá la página: puede que el taller se haya actualizado.',
    );
    expect(alert).toHaveFocus();
    expect(loadPage).toHaveBeenCalledOnce();
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });
});
