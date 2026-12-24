import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore } from '../../entities/session';
import { ApiClientContext, createApiClient } from '../../shared/api/http';
import { createFakeFetch } from '../../shared/api/http/fake-fetch';
import AdminDialog from './AdminDialog';

const ANA = {
  id: 12,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  status: 'active',
  emailVerified: true,
  privacyVersion: '2026-10-dev',
  createdAt: '2026-10-05T12:00:00.000Z',
  updatedAt: '2026-10-05T12:00:00.000Z',
};
const PAGE = { data: [ANA], meta: { page: 1, perPage: 25, total: 1, lastPage: 1 } };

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
  sessionStore.setState({
    status: 'signed-in',
    user: { id: 1, name: 'Olga Ruiz', email: 'olga@x.com', role: 'admin', privacyAccepted: true },
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
});

function renderDialog() {
  const onClose = vi.fn();
  const fake = createFakeFetch([{ status: 200, json: PAGE }]);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc' });
  render(
    <ApiClientContext value={client}>
      <AdminDialog onClose={onClose} />
    </ApiClientContext>,
  );
  return { onClose, user: userEvent.setup() };
}

describe('the dialog that holds the administration', () => {
  it('opens as a modal on «Cuentas» and closes with «Cerrar»', async () => {
    const { onClose, user } = renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Administración' });
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Cuentas' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('stays open when a confirmation inside it closes', async () => {
    const { onClose, user } = renderDialog();
    await user.click(await screen.findByRole('button', { name: 'Deshabilitar a Ana Pérez' }));
    const confirmation = screen.getByRole('dialog', {
      name: '¿Deshabilitar la cuenta de Ana Pérez?',
    });
    fireEvent(confirmation, new Event('close'));
    expect(
      screen.queryByRole('dialog', { name: '¿Deshabilitar la cuenta de Ana Pérez?' }),
    ).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Administración' })).toHaveAttribute('open');
  });
});
