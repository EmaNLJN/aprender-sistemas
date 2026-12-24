import { createRef } from 'react';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import { accessRequests } from '../../../features/sign-in';
import usePagedList, { type LoadPage } from '../lib/use-paged-list';
import type { AdminOutcome, ListPage } from '../model/types';
import ListView from './ListView';
import { OLGA } from './render-admin';
import Pagination from './Pagination';

vi.mock('../../../shared/lib/reload-document', () => ({ reloadDocument: vi.fn() }));

interface Query {
  readonly page: number;
}

interface Item {
  readonly id: number;
  readonly name: string;
}

const TEXTS = {
  loading: 'Cargando las cuentas…',
  failed: 'No pudimos cargar las cuentas.',
  empty: 'No hay cuentas con esa búsqueda o esos filtros.',
  noun: { one: 'cuenta', many: 'cuentas' },
};
const FIRST: Query = { page: 1 };
const TITLE = createRef<HTMLHeadingElement>();

function pageOf(
  items: Item[],
  page: number,
  lastPage: number,
  total: number,
): AdminOutcome<ListPage<Item>> {
  return { ok: true, value: { items, meta: { page, lastPage, total } } };
}

function failed(failure: ApiFailure): AdminOutcome<ListPage<Item>> {
  return { ok: false, failure };
}

const Harness = ({ load }: { readonly load: LoadPage<Query, Item> }) => {
  const list = usePagedList(load, FIRST, 1);
  return (
    <ListView list={list} texts={TEXTS} titleRef={TITLE} onClear={() => list.search(FIRST)}>
      {(items) => (
        <ul>
          {items.map((item) => (
            <li key={item.id}>{item.name}</li>
          ))}
        </ul>
      )}
    </ListView>
  );
};

function renderList(...outcomes: AdminOutcome<ListPage<Item>>[]) {
  const load = vi.fn<LoadPage<Query, Item>>();
  for (const outcome of outcomes) load.mockResolvedValueOnce(outcome);
  render(<Harness load={load} />);
  return { load, user: userEvent.setup() };
}

afterEach(() => vi.mocked(reloadDocument).mockClear());

describe('the pagination', () => {
  it.each([
    [1, 'Página 1 de 1 · 1 cuenta'],
    [2, 'Página 1 de 1 · 2 cuentas'],
  ])('counts %i in words that agree', (total, text) => {
    render(
      <Pagination
        meta={{ page: 1, lastPage: 1, total }}
        noun={{ one: 'cuenta', many: 'cuentas' }}
        onPage={vi.fn()}
      />,
    );
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Páginas de cuentas' })).toBeInTheDocument();
  });
});

describe('a paged list', () => {
  it('says that it loads, then shows the page and where it is', async () => {
    renderList(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 3, 52));
    expect(screen.getByText('Cargando las cuentas…')).toBeInTheDocument();
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getByText('Página 1 de 3 · 52 cuentas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  });

  it('asks once for the last page when a later page comes back empty', async () => {
    const { load, user } = renderList(
      pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 2, 26),
      pageOf([], 2, 1, 25),
      pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 1, 25),
    );
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Página 1 de 1 · 25 cuentas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    expect(load.mock.calls.map(([query]) => query.page)).toEqual([1, 2, 1]);
  });

  it('offers to clear when the first page is empty', async () => {
    const { load, user } = renderList(
      pageOf([], 1, 1, 0),
      pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 1, 1),
    );
    await user.click(await screen.findByRole('button', { name: 'Limpiar los filtros' }));
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('says that it did not load, with the common message, and retries the same query', async () => {
    const { load, user } = renderList(
      failed({ kind: 'network' }),
      pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 1, 1),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos cargar las cuentas.');
    expect(alert).toHaveTextContent(
      'No pudimos conectar con el taller. Revisá tu conexión y probá de nuevo.',
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    expect(load.mock.calls.map(([query]) => query)).toEqual([FIRST, FIRST]);
  });

  it('takes the error away while it asks again', async () => {
    const { load, user } = renderList(failed({ kind: 'network' }));
    load.mockReturnValueOnce(new Promise(() => {}));
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Cargando las cuentas…')).toBeInTheDocument();
  });

  it('reloads the taller when the account was disabled', async () => {
    renderList(
      failed({
        kind: 'response',
        status: 403,
        code: 'account_disabled',
        message: 'Tu cuenta está deshabilitada.',
        fieldErrors: {},
        retryAfterSeconds: null,
      }),
    );
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('does not let retry before Retry-After', async () => {
    renderList(
      failed({
        kind: 'response',
        status: 429,
        code: 'too_many_requests',
        message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
        fieldErrors: {},
        retryAfterSeconds: 30,
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podés volver a intentar en 30 segundos.',
    );
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeDisabled();
  });

  it('offers to reload instead of retrying when the role was lost', async () => {
    const { user } = renderList(
      failed({
        kind: 'response',
        status: 403,
        code: 'forbidden',
        message: 'No tenés permiso para hacer esto.',
        fieldErrors: {},
        retryAfterSeconds: null,
      }),
    );
    await user.click(await screen.findByRole('button', { name: 'Recargar' }));
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(reloadDocument).toHaveBeenCalledOnce();
  });
});

interface Deferred {
  readonly query: Query;
  readonly signal: AbortSignal;
  settle(outcome: AdminOutcome<ListPage<Item>>): Promise<void>;
}

function renderPendingList() {
  const pending: Deferred[] = [];
  const load: LoadPage<Query, Item> = (query, signal) =>
    new Promise((resolve) => {
      pending.push({
        query,
        signal,
        settle: (outcome) => act(async () => resolve(outcome)),
      });
    });
  const view = renderHook(() => usePagedList(load, FIRST, 1));
  return { ...view, pending };
}

describe('the requests of a paged list', () => {
  it('keeps the rows on screen while the next page is on its way', async () => {
    const { result, pending } = renderPendingList();
    await pending[0].settle(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 2, 26));
    act(() => result.current.search({ page: 2 }));
    expect(result.current.loading).toBe(true);
    expect(result.current.page?.items).toEqual([{ id: 1, name: 'Ana Pérez' }]);
  });

  it('ignores an answer that arrives after that of a later search', async () => {
    const { result, pending } = renderPendingList();
    act(() => result.current.search({ page: 2 }));
    await pending[1].settle(pageOf([{ id: 2, name: 'Beto Gómez' }], 2, 2, 26));
    await pending[0].settle(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 2, 26));
    expect(pending[0].signal.aborted).toBe(true);
    expect(result.current.page?.items).toEqual([{ id: 2, name: 'Beto Gómez' }]);
    expect(result.current.loading).toBe(false);
  });

  it('aborts the request in flight and ignores its answer once unmounted', async () => {
    const { unmount, pending } = renderPendingList();
    unmount();
    expect(pending[0].signal.aborted).toBe(true);
    await pending[0].settle(
      failed({
        kind: 'response',
        status: 403,
        code: 'account_disabled',
        message: 'Tu cuenta está deshabilitada.',
        fieldErrors: {},
        retryAfterSeconds: null,
      }),
    );
    expect(reloadDocument).not.toHaveBeenCalled();
  });

  it('asks again when a row is replaced while a request is on its way', async () => {
    const { result, pending } = renderPendingList();
    await pending[0].settle(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 2, 26));
    const { replace } = result.current;
    act(() => result.current.search({ page: 1 }));
    act(() => replace({ id: 1, name: 'Ana Gómez' }));
    expect(pending).toHaveLength(3);
    await pending[1].settle(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 2, 26));
    expect(result.current.page?.items).toEqual([{ id: 1, name: 'Ana Gómez' }]);
    await pending[2].settle(pageOf([{ id: 1, name: 'Ana Gómez' }], 1, 2, 26));
    expect(result.current.loading).toBe(false);
  });

  it('asks nothing when a row is replaced on a settled page', async () => {
    const { result, pending } = renderPendingList();
    await pending[0].settle(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 1, 1));
    act(() => result.current.replace({ id: 1, name: 'Ana Gómez' }));
    expect(result.current.page?.items).toEqual([{ id: 1, name: 'Ana Gómez' }]);
    expect(pending).toHaveLength(1);
  });

  it('goes back a page when the last row of the last page is removed', async () => {
    const { result, pending } = renderPendingList();
    act(() => result.current.search({ page: 2 }));
    await pending[1].settle(pageOf([{ id: 26, name: 'Zoe Sosa' }], 2, 2, 26));
    act(() => {
      result.current.remove(26);
      result.current.reload();
    });
    await pending[2].settle(pageOf([], 2, 1, 25));
    await waitFor(() => expect(pending).toHaveLength(4));
    expect(pending[3].query).toEqual({ page: 1 });
    await pending[3].settle(pageOf([{ id: 1, name: 'Ana Pérez' }], 1, 1, 25));
    expect(result.current.page?.meta).toEqual({ page: 1, lastPage: 1, total: 25 });
  });
});

describe('a list left without rows while it asks again', () => {
  it('says that it loads instead of that there is nothing', async () => {
    const load = vi
      .fn<LoadPage<Query, Item>>()
      .mockResolvedValueOnce(pageOf([{ id: 26, name: 'Zoe Sosa' }], 1, 1, 1))
      .mockReturnValueOnce(new Promise(() => {}));
    const Revoker = () => {
      const list = usePagedList(load, FIRST, 1);
      const revoke = () => {
        list.remove(26);
        list.reload();
      };
      return (
        <ListView list={list} texts={TEXTS} titleRef={TITLE} onClear={() => list.search(FIRST)}>
          {(items) => (
            <button type="button" onClick={revoke}>
              {items.map((item) => item.name)}
            </button>
          )}
        </ListView>
      );
    };
    render(<Revoker />);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Zoe Sosa' }));
    expect(screen.getByText('Cargando las cuentas…')).toBeInTheDocument();
    expect(screen.queryByText(TEXTS.empty)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Limpiar los filtros' })).toBeNull();
  });
});

describe('an empty page that is not past the end', () => {
  it('asks for nothing else when the pages reach the one asked', async () => {
    const { result, pending } = renderPendingList();
    act(() => result.current.search({ page: 2 }));
    await pending[1].settle(pageOf([], 2, 2, 26));
    expect(pending).toHaveLength(2);
    expect(result.current.loading).toBe(false);
  });

  it('asks for nothing else on the first page', async () => {
    const { result, pending } = renderPendingList();
    await pending[0].settle(pageOf([], 1, 0, 0));
    expect(pending).toHaveLength(1);
    expect(result.current.page?.items).toEqual([]);
  });
});

describe('a list without a session', () => {
  it('asks to sign in again', async () => {
    renderList(
      failed({
        kind: 'response',
        status: 401,
        code: 'unauthenticated',
        message: 'Iniciá sesión para continuar.',
        fieldErrors: {},
        retryAfterSeconds: null,
      }),
    );
    await waitFor(() =>
      expect(accessRequests.current()).toMatchObject({ presentation: 'dialog', reason: 'expired' }),
    );
    act(() => accessRequests.finish({ ...OLGA }));
  });
});
