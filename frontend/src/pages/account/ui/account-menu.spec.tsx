import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../../entities/session';
import { OtherAccountExitContext } from '../../../features/sign-in';
import { ApiClientContext, createApiClient, type FetchLike } from '../../../shared/api/http';
import { createFakeFetch, type FakeReply } from '../../../shared/api/http/fake-fetch';
import AccountMenu from './AccountMenu';

const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};
const NOTE =
  'Al salir, enviamos tus cambios a tu cuenta y borramos de este navegador lo que guardó.';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

let entryHost: HTMLElement;

beforeEach(() => {
  entryHost = document.createElement('div');
  document.body.append(entryHost);
  sessionStore.setState({
    status: 'signed-in',
    user: ANA,
    features: { passwordReset: false, registration: false },
    contentVersion: null,
  });
});

afterEach(() => {
  entryHost.remove();
  vi.useRealTimers();
});

function renderMenu(replies: readonly FakeReply[] = [], fetch?: FetchLike) {
  const user = userEvent.setup();
  const fake = createFakeFetch(replies);
  const client = createApiClient({
    fetch: fetch ?? fake.fetch,
    readCookies: () => 'XSRF-TOKEN=abc',
  });
  const reloadDocument = vi.fn();
  const leaveForOtherAccount = vi.fn();
  render(
    <ApiClientContext value={client}>
      <OtherAccountExitContext value={leaveForOtherAccount}>
        <AccountMenu entryHost={entryHost} reloadDocument={reloadDocument} />
      </OtherAccountExitContext>
    </ApiClientContext>,
  );
  return {
    user,
    calls: fake.calls,
    reloadDocument,
    leaveForOtherAccount,
    entry: () => within(entryHost).getByRole('button', { name: 'Tu cuenta' }),
  };
}

describe('«Tu cuenta»', () => {
  it('puts no entry while the account is missing or has not accepted the notice', () => {
    sessionStore.setState({ user: null, status: 'signed-out' });
    renderMenu();
    expect(entryHost).toBeEmptyDOMElement();
    act(() => {
      sessionStore.setState({ user: { ...ANA, privacyAccepted: false }, status: 'signed-in' });
    });
    expect(entryHost).toBeEmptyDOMElement();
  });

  it('puts the entry in its own element and opens a dialog with the name, the email and the note', async () => {
    const { user, entry } = renderMenu();
    await user.click(entry());
    const dialog = screen.getByRole('dialog', { name: 'Tu cuenta' });
    expect(dialog).toHaveTextContent('Ana Pérez · ana@x.com');
    expect(dialog).toHaveTextContent(NOTE);
    expect(entry()).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes with «Volver al taller» and gives the focus back to the entry', async () => {
    const { user, entry } = renderMenu();
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Volver al taller' }));
    expect(screen.queryByRole('dialog', { name: 'Tu cuenta' })).toBeNull();
    expect(entry()).toHaveFocus();
  });

  it('signs out with X-Taller-User and reloads the document', async () => {
    const { user, entry, calls, reloadDocument } = renderMenu([{ status: 204 }]);
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(calls[0]?.path).toBe('/api/auth/logout');
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('reloads too when there was no session any more', async () => {
    const { user, entry, reloadDocument } = renderMenu([
      { status: 401, json: { message: 'Iniciá sesión para continuar.', code: 'unauthenticated' } },
    ]);
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('keeps the session and offers to retry when the sign-out fails', async () => {
    const { user, entry, reloadDocument } = renderMenu([
      { status: 503, text: '<html>' },
      { status: 204 },
    ]);
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cerrar la sesión.');
    expect(reloadDocument).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('keeps «Salir» busy while the server answers', async () => {
    const { user, entry } = renderMenu([], () => new Promise<Response>(() => {}));
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(screen.getByRole('button', { name: 'Saliendo…' })).toBeDisabled();
  });

  it('holds the retry of «Salir» until the Retry-After of a rate limit has passed', async () => {
    const { user, entry } = renderMenu([
      {
        status: 429,
        headers: { 'Retry-After': '60' },
        json: { message: 'Demasiados intentos.', code: 'too_many_requests' },
      },
    ]);
    await user.click(entry());
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    const retry = screen.getByRole('button', { name: 'Reintentar' });
    await act(() => vi.advanceTimersByTimeAsync(59_000));
    expect(retry).toBeDisabled();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(retry).toBeEnabled();
  });

  it('offers to reload when the session belongs to another account', async () => {
    const { user, entry, leaveForOtherAccount } = renderMenu([
      {
        status: 409,
        json: {
          message: 'La sesión cambió de cuenta: recargá la página.',
          code: 'account_mismatch',
        },
      },
    ]);
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La sesión cambió de cuenta: recargá la página.',
    );
    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(leaveForOtherAccount).toHaveBeenCalledOnce();
  });

  it('opens the privacy notice from «Tu cuenta»', async () => {
    const { user, entry } = renderMenu();
    await user.click(entry());
    await user.click(screen.getByRole('button', { name: 'Aviso de privacidad' }));
    expect(screen.getByRole('dialog', { name: 'Aviso de privacidad' })).toBeInTheDocument();
  });
});
