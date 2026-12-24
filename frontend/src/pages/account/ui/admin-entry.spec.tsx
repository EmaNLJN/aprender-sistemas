import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../../entities/session';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { createFakeFetch } from '../../../shared/api/http/fake-fetch';
import AccountMenu, { type AdministrationProps } from './AccountMenu';

const OLGA: PublishedUser = {
  id: 1,
  name: 'Olga Ruiz',
  email: 'olga@x.com',
  role: 'admin',
  privacyAccepted: true,
};
const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};

const FakeAdministration = ({ onClose }: AdministrationProps) => (
  <button type="button" onClick={onClose}>
    Cerrar la administración de prueba
  </button>
);

let entryHost: HTMLElement;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

beforeEach(() => {
  entryHost = document.createElement('div');
  document.body.append(entryHost);
});

afterEach(() => {
  entryHost.remove();
});

function renderMenu(account: PublishedUser, withAdministration = true) {
  sessionStore.setState({
    status: 'signed-in',
    user: account,
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
  const client = createApiClient({ fetch: createFakeFetch([]).fetch, readCookies: () => '' });
  render(
    <ApiClientContext value={client}>
      <AccountMenu
        entryHost={entryHost}
        administration={withAdministration ? FakeAdministration : undefined}
        reloadDocument={vi.fn()}
      />
    </ApiClientContext>,
  );
  return {
    user: userEvent.setup(),
    entry: within(entryHost).getByRole('button', { name: 'Tu cuenta' }),
  };
}

describe('the entry to the administration', () => {
  it('does not exist for a student', async () => {
    const { user, entry } = renderMenu(ANA);
    await user.click(entry);
    expect(screen.getByRole('dialog', { name: 'Tu cuenta' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Administrar el taller' })).toBeNull();
  });

  it('does not exist when nobody mounts the administration', async () => {
    const { user, entry } = renderMenu(OLGA, false);
    await user.click(entry);
    expect(screen.queryByRole('button', { name: 'Administrar el taller' })).toBeNull();
  });

  it('closes «Tu cuenta», opens the administration and gives the focus back to the entry on close', async () => {
    const { user, entry } = renderMenu(OLGA);
    await user.click(entry);
    await user.click(screen.getByRole('button', { name: 'Administrar el taller' }));
    expect(screen.queryByRole('dialog', { name: 'Tu cuenta' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cerrar la administración de prueba' }));
    expect(screen.queryByRole('button', { name: 'Cerrar la administración de prueba' })).toBeNull();
    expect(entry).toHaveFocus();
  });

  it('takes the administration away when the account stops being an admin', async () => {
    const { user, entry } = renderMenu(OLGA);
    await user.click(entry);
    await user.click(screen.getByRole('button', { name: 'Administrar el taller' }));
    act(() => sessionStore.setState({ user: ANA }));
    expect(screen.queryByRole('button', { name: 'Cerrar la administración de prueba' })).toBeNull();
    expect(entry).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the two links of «Tu cuenta» apart', async () => {
    const { user, entry } = renderMenu(OLGA);
    await user.click(entry);
    const privacy = screen.getByRole('button', { name: 'Aviso de privacidad' });
    const administer = screen.getByRole('button', { name: 'Administrar el taller' });
    expect(privacy.parentElement).toBe(administer.parentElement);
    expect(privacy.parentElement).toHaveClass('account-links');
  });
});
