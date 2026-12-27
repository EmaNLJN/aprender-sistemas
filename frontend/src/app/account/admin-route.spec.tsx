import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../entities/session';
import { ApiClientContext, createApiClient } from '../../shared/api/http';
import { createFakeFetch } from '../../shared/api/http/fake-fetch';
import AdminRoute from './AdminRoute';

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

function renderRoute() {
  const onClose = vi.fn();
  const fake = createFakeFetch([{ status: 200, json: PAGE }]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  render(
    <ApiClientContext value={client}>
      <AdminRoute onClose={onClose} withoutRole={<h1>Mi recorrido</h1>} />
    </ApiClientContext>,
  );
  return { onClose, user: userEvent.setup() };
}

describe('the administration on its route', () => {
  it('opens on «Cuentas» and hands «Cerrar» to who drew it', async () => {
    const { onClose, user } = renderRoute();

    expect(screen.getByRole('button', { name: 'Cuentas' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows the route instead when the account on screen stops being an admin', () => {
    renderRoute();

    act(() => sessionStore.setState({ user: { ...OLGA, role: 'student' } }));

    expect(screen.queryByRole('region', { name: 'Administración' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Mi recorrido' })).toBeVisible();
  });
});
