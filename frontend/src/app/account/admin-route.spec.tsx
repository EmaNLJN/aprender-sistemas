import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps, ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../entities/session';
import { ApiClientContext, createApiClient } from '../../shared/api/http';
import { createFakeFetch } from '../../shared/api/http/fake-fetch';
import AdminRoute from './AdminRoute';
import type { AdminCode, LoadAdminCode } from './use-admin-code';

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

// Reading the whole administration for the first time can take longer than a test waits.
beforeAll(async () => {
  await import('../../pages/admin');
});

afterEach(() => vi.restoreAllMocks());

beforeEach(() => {
  vi.spyOn(window, 'fetch').mockResolvedValue(new Response(''));
  sessionStore.setState({
    status: 'signed-in',
    user: OLGA,
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
});

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: Error): void;
}

function deferred<T>(): Deferred<T> {
  let settle: Pick<Deferred<T>, 'resolve' | 'reject'> = {
    resolve: () => undefined,
    reject: () => undefined,
  };
  const promise = new Promise<T>((resolve, reject) => {
    settle = { resolve, reject };
  });
  return {
    promise,
    resolve: (value) => settle.resolve(value),
    reject: (reason) => settle.reject(reason),
  };
}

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
  const GONE = 'Recargá la página: puede que el taller se haya actualizado.';

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  // A fresh copy of the modules: the one of the tests above already has the code.
  async function renderFresh(loadPage: LoadAdminCode, role: PublishedUser['role'] = 'admin') {
    vi.resetModules();
    const session = await import('../../entities/session');
    const { default: FreshRoute } = await import('./AdminRoute');
    const { reloadDocument } = await import('../../shared/lib/reload-document');
    const become = (next: PublishedUser['role']) =>
      session.sessionStore.setState({ status: 'signed-in', user: { ...OLGA, role: next } });
    become(role);
    render(
      <>
        <button type="button">Mi recorrido, en el menú</button>
        <main id="main">
          <FreshRoute onClose={vi.fn()} withoutRole={<h1>Mi recorrido</h1>} loadPage={loadPage} />
        </main>
      </>,
    );
    return { become, reloadDocument, user: userEvent.setup() };
  }

  // The page itself has its own tests: here only its arrival matters.
  const PAGE_CODE = {
    AdminPage: ({ takesFocus }: { readonly takesFocus?: boolean }) => (
      <h2>Administración{takesFocus ? ', con el foco' : ''}</h2>
    ),
    ContentTitlesProvider: ({ children }: { readonly children: ReactNode }) => children,
  } as unknown as AdminCode;

  it('is not asked for by an account without the role', async () => {
    const loadPage = vi.fn(() => Promise.resolve(PAGE_CODE));
    await renderFresh(loadPage, 'student');
    expect(screen.getByRole('heading', { name: 'Mi recorrido' })).toBeVisible();
    expect(loadPage).not.toHaveBeenCalled();
  });

  it('says that it is on its way, with the focus, and hands it to the page', async () => {
    await renderFresh(() => Promise.resolve(PAGE_CODE));
    expect(
      await screen.findByRole('heading', { name: 'Administración, con el foco' }),
    ).toBeVisible();
  });

  it('leaves the focus alone when the person already moved on', async () => {
    const code = deferred<AdminCode>();
    const { user } = await renderFresh(() => code.promise);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando la administración…');
    expect(screen.getByRole('status')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Mi recorrido, en el menú' }));
    code.resolve(PAGE_CODE);
    expect(await screen.findByRole('heading', { name: 'Administración' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Mi recorrido, en el menú' })).toHaveFocus();
  });

  it('offers to reload when the server answers but the file is gone', async () => {
    const gone = new Error('gone');
    const loadPage = vi.fn(() => Promise.reject(gone));
    const { reloadDocument, user } = await renderFresh(loadPage);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(`No pudimos abrir la administración. ${GONE}`);
    await waitFor(() => expect(alert).toHaveFocus());
    expect(within(alert).queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(console.error).toHaveBeenCalledWith('No se pudo abrir la administración.', gone);
    await user.click(within(alert).getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
    expect(loadPage).toHaveBeenCalledOnce();
  });

  it('does not ask for the file until the server answers, and offers to try again', async () => {
    vi.mocked(window.fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const loadPage = vi.fn<LoadAdminCode>(() => Promise.resolve(PAGE_CODE));
    const { user } = await renderFresh(loadPage);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'No pudimos abrir la administración. Revisá tu conexión y volvé a intentar.',
    );
    expect(within(alert).queryByRole('button', { name: 'Recargar' })).toBeNull();
    expect(loadPage).not.toHaveBeenCalled();
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByRole('heading', { name: 'Administración, con el foco' }),
    ).toBeVisible();
    expect(loadPage).toHaveBeenCalledOnce();
  });

  it('does not offer to reload when the connection is lost halfway', async () => {
    vi.mocked(window.fetch)
      .mockResolvedValueOnce(new Response(''))
      .mockRejectedValue(new TypeError('Failed to fetch'));
    await renderFresh(() => Promise.reject(new TypeError('Failed to fetch')));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('button', { name: 'Reintentar' })).toBeVisible();
    expect(within(alert).queryByRole('button', { name: 'Recargar' })).toBeNull();
  });

  it('forgets a download that the account left behind', async () => {
    const first = deferred<AdminCode>();
    const second = deferred<AdminCode>();
    const loadPage = vi
      .fn<LoadAdminCode>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const { become } = await renderFresh(loadPage);
    act(() => become('student'));
    act(() => become('admin'));
    await act(async () => first.reject(new Error('late')));
    expect(screen.queryByRole('alert')).toBeNull();
    second.resolve(PAGE_CODE);
    expect(await screen.findByRole('heading', { name: /^Administración/ })).toBeVisible();
  });
});
