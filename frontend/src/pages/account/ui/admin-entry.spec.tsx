import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../../entities/session';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { createFakeFetch } from '../../../shared/api/http/fake-fetch';
import AccountMenu from './AccountMenu';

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

function renderMenu(account: PublishedUser) {
  sessionStore.setState({
    status: 'signed-in',
    user: account,
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
  const client = createApiClient({ fetch: createFakeFetch([]).fetch, readCookies: () => '' });
  render(
    <ApiClientContext value={client}>
      <AccountMenu entryHost={entryHost} reloadDocument={vi.fn()} />
    </ApiClientContext>,
  );
  return {
    user: userEvent.setup(),
    entry: within(entryHost).getByRole('button', { name: 'Tu cuenta' }),
  };
}

const administrationLink = () => screen.queryByRole('link', { name: 'Administrar el taller' });

describe('the entry to the administration', () => {
  it('does not exist for a student', async () => {
    const { user, entry } = renderMenu(ANA);
    await user.click(entry);
    expect(screen.getByRole('dialog', { name: 'Tu cuenta' })).toBeInTheDocument();
    expect(administrationLink()).toBeNull();
  });

  it('is a link to the route that closes «Tu cuenta»', async () => {
    const { user, entry } = renderMenu(OLGA);
    await user.click(entry);
    expect(administrationLink()).toHaveAttribute('href', '#administracion');
    await user.click(screen.getByRole('link', { name: 'Administrar el taller' }));
    expect(screen.queryByRole('dialog', { name: 'Tu cuenta' })).toBeNull();
    expect(entry).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the two links of «Tu cuenta» apart', async () => {
    const { user, entry } = renderMenu(OLGA);
    await user.click(entry);
    const privacy = screen.getByRole('button', { name: 'Aviso de privacidad' });
    const administer = screen.getByRole('link', { name: 'Administrar el taller' });
    expect(privacy.parentElement).toBe(administer.parentElement);
    expect(privacy.parentElement).toHaveClass('account-links');
  });
});
