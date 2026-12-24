import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSession, stubDialogs } from '../../../features/sign-in/ui/render-access';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import AccountMenu from './AccountMenu';
import { ANA } from './render-account';

let entryHost: HTMLElement;

beforeAll(stubDialogs);

beforeEach(() => {
  entryHost = document.createElement('div');
  document.body.append(entryHost);
  resetSession(ANA);
});

afterEach(() => {
  entryHost.remove();
});

async function openAccount(replies: readonly FakeReply[] = []) {
  const user = userEvent.setup();
  const client = createApiClient({
    fetch: createFakeFetch(replies).fetch,
    readCookies: () => 'XSRF-TOKEN=abc',
  });
  const reloadDocument = vi.fn();
  render(
    <ApiClientContext value={client}>
      <AccountMenu entryHost={entryHost} reloadDocument={reloadDocument} />
    </ApiClientContext>,
  );
  await user.click(within(entryHost).getByRole('button', { name: 'Tu cuenta' }));
  return { user, account: screen.getByRole('dialog', { name: 'Tu cuenta' }), reloadDocument };
}

function buttonNames(container: HTMLElement): string[] {
  return within(container)
    .getAllByRole('button')
    .map((button) => button.textContent ?? '');
}

describe('the actions of «Tu cuenta»', () => {
  it('offers to change the password after the privacy notice and before «Salir»', async () => {
    const { account } = await openAccount();
    const names = buttonNames(account);
    expect(names).toContain('Cambiar la contraseña');
    expect(names.indexOf('Aviso de privacidad')).toBeLessThan(
      names.indexOf('Cambiar la contraseña'),
    );
    expect(names.indexOf('Cambiar la contraseña')).toBeLessThan(names.indexOf('Salir'));
  });

  it('opens its own dialog, outside «Tu cuenta», with the focus on the first field', async () => {
    const { user, account } = await openAccount();
    await user.click(within(account).getByRole('button', { name: 'Cambiar la contraseña' }));
    const action = screen.getByRole('dialog', { name: 'Cambiar la contraseña' });
    await waitFor(() => expect(within(action).getByLabelText('Contraseña actual')).toHaveFocus());
    expect(account).not.toContainElement(action);
  });

  it('closing the action keeps «Tu cuenta» and gives the focus back to its button', async () => {
    const { user, account } = await openAccount();
    const opener = within(account).getByRole('button', { name: 'Cambiar la contraseña' });
    await user.click(opener);
    const action = screen.getByRole('dialog', { name: 'Cambiar la contraseña' });
    await user.click(within(action).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Cambiar la contraseña' })).toBeNull(),
    );
    expect(screen.getByRole('dialog', { name: 'Tu cuenta' })).toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('offers the three actions in order, after the privacy notice and before «Salir»', async () => {
    const { account } = await openAccount();
    const names = buttonNames(account);
    const positions = [
      'Aviso de privacidad',
      'Cambiar la contraseña',
      'Descargar mis datos',
      'Borrar mi cuenta',
      'Salir',
    ].map((name) => names.indexOf(name));
    expect(positions).not.toContain(-1);
    expect([...positions].sort((left, right) => left - right)).toEqual(positions);
  });

  it('gives the actions the reload of the document', async () => {
    const mismatch = {
      status: 409,
      json: { message: 'La sesión cambió de cuenta.', code: 'account_mismatch' },
    };
    const { user, account, reloadDocument } = await openAccount([mismatch]);
    await user.click(within(account).getByRole('button', { name: 'Descargar mis datos' }));
    await user.type(screen.getByLabelText('Tu contraseña'), 'una frase larga para el taller');
    await user.click(
      within(screen.getByRole('dialog', { name: 'Descargá los datos de tu cuenta' })).getByRole(
        'button',
        { name: 'Descargar mis datos' },
      ),
    );
    await user.click(await screen.findByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });
});
