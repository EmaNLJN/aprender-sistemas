import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { accessRequests } from '../../../features/sign-in';
import type { FetchLike } from '../../../shared/api/http';
import { createFakeFetch } from '../../../shared/api/http/fake-fetch';
import { OtherAccountExitContext } from '../../../features/sign-in';
import { reloadDocument } from '../../../shared/lib/reload-document';
import { adminUserBodyFactory, pageBody } from '../model/admin.factory';
import AccountsSection from './AccountsSection';
import { OLGA, renderAdmin, renderWithFetch, signInAs, stubDialogs } from './render-admin';

vi.mock('../../../shared/lib/reload-document', () => ({ reloadDocument: vi.fn() }));

const ANA = adminUserBodyFactory.build({ id: 12, name: 'Ana Pérez', email: 'ana@x.com' });
const BETO = adminUserBodyFactory.build({ id: 13, name: 'Beto Gómez', role: 'admin' });
const OWN = adminUserBodyFactory.build({
  id: OLGA.id,
  name: OLGA.name,
  email: OLGA.email,
  role: 'admin',
});
const LEAVING = adminUserBodyFactory.build({ id: 14, name: 'Carla Díaz', status: 'deleting' });
const UNVERIFIED = adminUserBodyFactory.build({ id: 15, name: 'Dani Paz', emailVerified: false });
const LAST_ADMIN = { message: 'Tiene que quedar al menos un admin activo.', code: 'last_admin' };
const NOT_JSON = { status: 502, text: '<html>Bad Gateway</html>' } as const;

function queryOf(path: string | undefined): Record<string, string> {
  return Object.fromEntries(new URL(path ?? '', 'http://taller').searchParams);
}

function renderSection(replies: Parameters<typeof renderAdmin>[1], leave = () => undefined) {
  return renderAdmin(
    <OtherAccountExitContext value={leave}>
      <AccountsSection ownId={OLGA.id} />
    </OtherAccountExitContext>,
    replies,
  );
}

beforeAll(stubDialogs);
beforeEach(() => signInAs());
afterEach(() => {
  vi.mocked(reloadDocument).mockClear();
  act(() => accessRequests.finish(OLGA));
});

describe('the list of accounts', () => {
  it('marks the own account and offers nothing on it nor on one being deleted', async () => {
    renderSection([{ status: 200, json: pageBody([OWN, ANA, LEAVING, UNVERIFIED]) }]);
    const table = await screen.findByRole('table', { name: 'Cuentas del taller, por nombre' });
    const own = within(table).getByRole('row', { name: /Olga Ruiz \(vos\)/ });
    expect(within(own).queryByRole('group', { name: /^Acciones sobre/ })).toBeNull();
    const leaving = within(table).getByRole('row', { name: /Carla Díaz/ });
    expect(leaving).toHaveTextContent('Borrándose');
    expect(within(leaving).queryByRole('group', { name: /^Acciones sobre/ })).toBeNull();
    expect(within(table).getByRole('row', { name: /Dani Paz/ })).toHaveTextContent('Sin verificar');
    const ana = within(table).getByRole('row', { name: /Ana Pérez/ });
    expect(
      within(within(ana).getByRole('group', { name: 'Acciones sobre Ana Pérez' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'Deshabilitar a Ana Pérez',
      'Hacer admin a Ana Pérez',
      'Borrar la cuenta de Ana Pérez',
    ]);
  });

  it('asks nothing while typing and asks once when the search is sent', async () => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([ANA]) }]);
    await screen.findByRole('table');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'ana');
    expect(calls).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    expect(queryOf(calls[1]?.path)).toEqual({ page: '1', perPage: '25', q: 'ana' });
  });

  it('goes back to the first page when a filter changes', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA], 1, 2, 30) },
      { status: 200, json: pageBody([BETO], 2, 2, 30) },
      { status: 200, json: pageBody([BETO]) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Página 2 de 2 · 30 cuentas');
    await user.selectOptions(screen.getByLabelText('Rol'), 'admin');
    await vi.waitFor(() => expect(calls).toHaveLength(3));
    expect(queryOf(calls[2]?.path)).toEqual({ page: '1', perPage: '25', role: 'admin' });
  });

  it('goes back to the first page when a search is sent or the status changes', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA], 1, 2, 30) },
      { status: 200, json: pageBody([BETO], 2, 2, 30) },
      { status: 200, json: pageBody([ANA], 1, 2, 30) },
      { status: 200, json: pageBody([BETO], 2, 2, 30) },
      { status: 200, json: pageBody([ANA]) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Página 2 de 2 · 30 cuentas');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByText('Página 1 de 2 · 30 cuentas');
    expect(queryOf(calls[2]?.path)).toEqual({ page: '1', perPage: '25', q: 'ana' });
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Página 2 de 2 · 30 cuentas');
    await user.selectOptions(screen.getByLabelText('Estado'), 'disabled');
    await vi.waitFor(() => expect(calls).toHaveLength(5));
    expect(queryOf(calls[4]?.path)).toEqual({
      page: '1',
      perPage: '25',
      q: 'ana',
      status: 'disabled',
    });
  });

  it('does not send a search longer than 80 characters', async () => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([ANA]) }]);
    await screen.findByRole('table');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'a'.repeat(81));
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(
      await screen.findByText('La búsqueda puede tener hasta 80 caracteres.'),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(1);
  });

  it('marks the table as busy while the next page is on its way', async () => {
    const first = createFakeFetch([{ status: 200, json: pageBody([ANA], 1, 2, 30) }]);
    const fetch: FetchLike = (input, init) =>
      first.calls.length === 0 ? first.fetch(input, init) : new Promise(() => {});
    const user = renderWithFetch(<AccountsSection ownId={OLGA.id} />, fetch);
    const table = await screen.findByRole('region', { name: 'Cuentas del taller, por nombre' });
    expect(table).toHaveAttribute('aria-busy', 'false');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(table).toHaveAttribute('aria-busy', 'true');
  });

  it('says when nothing matches and clears the search and the filters', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 200, json: pageBody([]) },
      { status: 200, json: pageBody([ANA]) },
    ]);
    await screen.findByRole('table');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'zzz');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await user.click(await screen.findByRole('button', { name: 'Limpiar los filtros' }));
    await screen.findByRole('table');
    expect(screen.getByLabelText('Buscar por nombre o email')).toHaveValue('');
    expect(queryOf(calls[2]?.path)).toEqual({ page: '1', perPage: '25' });
  });

  it('keeps the search when the list does not load and asks again with it', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      NOT_JSON,
      { status: 200, json: pageBody([ANA]) },
    ]);
    await screen.findByRole('table');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las cuentas.');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'El taller no respondió como esperábamos. Probá de nuevo en un rato.',
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await screen.findByRole('table');
    expect(queryOf(calls[2]?.path).q).toBe('ana');
    expect(screen.getByLabelText('Buscar por nombre o email')).toHaveValue('ana');
  });
});

describe('the actions on an account', () => {
  it('disables after the confirmation, updates the row, announces it and gives the focus back', async () => {
    const disabled = { ...ANA, status: 'disabled' };
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 200, json: { data: disabled } },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
    const dialog = screen.getByRole('dialog', { name: '¿Deshabilitar la cuenta de Ana Pérez?' });
    expect(calls).toHaveLength(1);
    await user.click(within(dialog).getByRole('button', { name: 'Deshabilitar' }));
    expect(calls[1]).toMatchObject({
      method: 'PATCH',
      path: '/api/admin/users/12',
      body: { status: 'disabled' },
    });
    expect(calls[1]?.headers['x-taller-user']).toBe('1');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('row', { name: /Ana Pérez/ })).toHaveTextContent('Deshabilitada');
    expect(screen.getByRole('status')).toHaveTextContent(
      'La cuenta de Ana Pérez quedó deshabilitada.',
    );
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Rehabilitar a Ana Pérez' })).toHaveFocus(),
    );
  });

  it('keeps the row and asks for the page again when the server protects the last admin', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([BETO]) },
      { status: 409, json: LAST_ADMIN },
      { status: 200, json: pageBody([BETO]) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Quitar admin a Beto Gómez' }));
    await user.click(screen.getByRole('button', { name: 'Quitar admin' }));
    const dialog = screen.getByRole('dialog', { name: '¿Quitarle el rol de admin a Beto Gómez?' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(LAST_ADMIN.message);
    await vi.waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]?.method).toBe('GET');
    expect(screen.getByRole('row', { name: /Beto Gómez/ })).toHaveTextContent('Admin');
  });

  it('says that a deletion with a lost answer may have been made and asks for the page', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 504, text: '<html>Gateway Timeout</html>' },
      { status: 200, json: pageBody([{ ...ANA, status: 'deleting' }]) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Borrar la cuenta de Ana Pérez' }));
    await user.click(screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }));
    await user.click(screen.getByRole('button', { name: 'Borrar la cuenta' }));
    await vi.waitFor(() =>
      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
        'Puede que se haya hecho igual: volvimos a pedir la lista para que veas cómo quedó.',
      ),
    );
    await vi.waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]?.method).toBe('GET');
  });

  it('deletes only after the box is checked and leaves the row in «Borrándose» without actions', async () => {
    const message =
      'Se está borrando la cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 202, json: { data: { id: 12, status: 'deleting' }, message } },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Borrar la cuenta de Ana Pérez' }));
    const confirm = screen.getByRole('button', { name: 'Borrar la cuenta' });
    expect(confirm).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }));
    await user.click(confirm);
    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/api/admin/users/12' });
    const row = screen.getByRole('row', { name: /Ana Pérez/ });
    expect(row).toHaveTextContent('Borrándose');
    expect(within(row).queryByRole('group', { name: /^Acciones sobre/ })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(message);
    await vi.waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Cuentas del taller, por nombre' })).toHaveFocus(),
    );
  });

  it('closes the confirmation without changes and asks to sign in again on a 401', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 401, json: { message: 'Iniciá sesión para continuar.', code: 'unauthenticated' } },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('No se hizo ningún cambio.');
    expect(accessRequests.current()).toMatchObject({ presentation: 'dialog', reason: 'expired' });
    await act(async () => accessRequests.finish(OLGA));
    expect(reloadDocument).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Deshabilitar a Ana Pérez' })).toHaveFocus(),
    );
  });

  it.each([
    ['an action', true],
    ['the list', false],
  ])(
    'leaves by the exit of the document when %s ends with another account',
    async (_case, acting) => {
      const leave = vi.fn();
      const expired = {
        status: 401,
        json: { message: 'Iniciá sesión para continuar.', code: 'unauthenticated' },
      };
      const { user } = renderSection(
        acting ? [{ status: 200, json: pageBody([ANA]) }, expired] : [expired],
        leave,
      );
      if (acting) {
        await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
        await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
      }
      await vi.waitFor(() => expect(accessRequests.current()).not.toBeNull());

      await act(async () => accessRequests.finish({ ...OLGA, id: 99 }));

      expect(leave).toHaveBeenCalledOnce();
      expect(reloadDocument).not.toHaveBeenCalled();
    },
  );

  it('explains a lost role, offers to reload and does not retry', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 403, json: { message: 'No tenés permiso para hacer esto.', code: 'forbidden' } },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('No tenés permiso para hacer esto.');
    expect(alert).toHaveTextContent(
      'Puede que tu cuenta ya no tenga el rol de admin. Recargá la página.',
    );
    expect(screen.queryByRole('button', { name: 'Deshabilitar' })).toBeNull();
    await user.click(within(alert).getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
    expect(calls).toHaveLength(2);
  });

  it('waits for Retry-After before letting the action be sent again', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      {
        status: 429,
        headers: { 'Retry-After': '30' },
        json: {
          message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
          code: 'too_many_requests',
        },
      },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Podés volver a intentar en 30 segundos.');
    expect(screen.getByRole('button', { name: 'Deshabilitar' })).toBeDisabled();
  });
});

function heldFetch(replies: Parameters<typeof createFakeFetch>[0], heldFrom: number) {
  const fake = createFakeFetch(replies);
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let count = 0;
  const fetch: FetchLike = async (input, init) => {
    count += 1;
    const reply = fake.fetch(input, init);
    if (count >= heldFrom) await gate;
    return reply;
  };
  return { fetch, release: () => act(async () => release()) };
}

const title = () => screen.getByRole('heading', { name: 'Cuentas del taller, por nombre' });

describe('the focus when what held it leaves the list', () => {
  it('goes to the title of the table on the last page and back on the first', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA], 1, 2, 30) },
      { status: 200, json: pageBody([BETO], 2, 2, 30) },
      { status: 200, json: pageBody([ANA], 1, 2, 30) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await vi.waitFor(() => expect(title()).toHaveFocus());
    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await screen.findByText('Página 1 de 2 · 30 cuentas');
    await vi.waitFor(() => expect(title()).toHaveFocus());
    expect(queryOf(calls[2]?.path).page).toBe('1');
  });

  it('goes to the title of the table after clearing the filters', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([]) },
      { status: 200, json: pageBody([ANA]) },
    ]);
    await user.click(await screen.findByRole('button', { name: 'Limpiar los filtros' }));
    await screen.findByRole('table');
    await vi.waitFor(() => expect(title()).toHaveFocus());
  });

  it('goes to the title of the table after retrying', async () => {
    const { user } = renderSection([NOT_JSON, { status: 200, json: pageBody([ANA]) }]);
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await screen.findByRole('table');
    await vi.waitFor(() => expect(title()).toHaveFocus());
  });

  it('goes to the title of the table when the focused row leaves after the dialog closed', async () => {
    const { fetch, release } = heldFetch(
      [
        { status: 200, json: pageBody([ANA, BETO]) },
        { status: 404, json: { message: 'No existe lo que pedís.', code: 'not_found' } },
        { status: 200, json: pageBody([BETO]) },
      ],
      3,
    );
    const user = renderWithFetch(<AccountsSection ownId={OLGA.id} />, fetch);
    await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa cuenta ya no existe.');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Deshabilitar a Ana Pérez' })).toHaveFocus(),
    );
    await release();
    await vi.waitFor(() => expect(title()).toHaveFocus());
  });

  it('stays on the row that is still there when the page arrives again', async () => {
    const { fetch, release } = heldFetch(
      [
        { status: 200, json: pageBody([BETO]) },
        { status: 409, json: LAST_ADMIN },
        { status: 200, json: pageBody([BETO]) },
      ],
      3,
    );
    const user = renderWithFetch(<AccountsSection ownId={OLGA.id} />, fetch);
    await user.click(await screen.findByRole('button', { name: 'Quitar admin a Beto Gómez' }));
    await user.click(screen.getByRole('button', { name: 'Quitar admin' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await release();
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Quitar admin a Beto Gómez' })).toHaveFocus(),
    );
  });

  it('leaves the focus where the person moved it', async () => {
    const { fetch, release } = heldFetch(
      [
        { status: 200, json: pageBody([ANA], 1, 2, 30) },
        { status: 200, json: pageBody([BETO], 2, 2, 30) },
      ],
      2,
    );
    const user = renderWithFetch(<AccountsSection ownId={OLGA.id} />, fetch);
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await user.click(screen.getByLabelText('Buscar por nombre o email'));
    await release();
    await screen.findByText('Página 2 de 2 · 30 cuentas');
    expect(screen.getByLabelText('Buscar por nombre o email')).toHaveFocus();
  });
});

describe('a list that is asking for another page', () => {
  it('says that it loads, keeps the rows and does not let act on them', async () => {
    const { fetch, release } = heldFetch(
      [
        { status: 200, json: pageBody([ANA], 1, 2, 30) },
        { status: 200, json: pageBody([BETO], 2, 2, 30) },
      ],
      2,
    );
    const user = renderWithFetch(<AccountsSection ownId={OLGA.id} />, fetch);
    await screen.findByRole('table');
    expect(screen.queryByText('Cargando las cuentas…')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Cargando las cuentas…')).toBeInTheDocument();
    const disable = screen.getByRole('button', { name: 'Deshabilitar a Ana Pérez' });
    expect(disable).toHaveAttribute('aria-disabled', 'true');
    await user.click(disable);
    expect(screen.queryByRole('dialog')).toBeNull();
    await release();
    expect(screen.queryByText('Cargando las cuentas…')).toBeNull();
    expect(screen.getByRole('button', { name: 'Quitar admin a Beto Gómez' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
  });
});

describe('the search and the filters together', () => {
  it('keeps each one when the other changes', async () => {
    const { user, calls } = renderSection([{ status: 200, json: pageBody([ANA]) }]);
    await screen.findByRole('table');
    await user.selectOptions(screen.getByLabelText('Rol'), 'admin');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'ana');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    await vi.waitFor(() => expect(calls).toHaveLength(3));
    expect(queryOf(calls[2]?.path)).toEqual({ page: '1', perPage: '25', q: 'ana', role: 'admin' });
    await user.selectOptions(screen.getByLabelText('Rol'), 'student');
    await vi.waitFor(() => expect(calls).toHaveLength(4));
    expect(queryOf(calls[3]?.path)).toEqual({
      page: '1',
      perPage: '25',
      q: 'ana',
      role: 'student',
    });
  });

  it('keeps apart two accounts with the same name', async () => {
    const warnings = vi.spyOn(console, 'error');
    const twin = { ...ANA, id: 99, email: 'ana2@x.com' };
    renderSection([{ status: 200, json: pageBody([ANA, twin]) }]);
    expect(await screen.findAllByRole('row', { name: /Ana Pérez/ })).toHaveLength(2);
    expect(warnings).not.toHaveBeenCalled();
    warnings.mockRestore();
  });
});
