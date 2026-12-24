import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { resetSession, stubDialogs } from '../../../features/sign-in/ui/render-access';
import { SignOutProgressContext, accessRequests, requestSignIn } from '../../../features/sign-in';
import { contentCopies } from '../../../shared/api/content';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';
import DeleteAccountDialog from './DeleteAccountDialog';
import {
  ANA,
  errorReply,
  holdAt,
  holdFirstReply,
  renderWithFetch,
  renderWithReplies,
  signInAgain,
  typeInto,
  type AccountUser,
} from './render-account';

const PASSWORD = 'una frase larga para el taller';
const DELETION =
  'Se está borrando tu cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';
const CONFIRMED: FakeReply = { status: 201, json: {} };
const DELETED: FakeReply = {
  status: 202,
  json: { data: { status: 'deleting' }, message: DELETION },
};
const TOO_MANY = 'Demasiados intentos. Esperá un momento antes de volver a probar.';

const ClosableDeletion = () => {
  const [open, setOpen] = useState(true);
  return open ? <DeleteAccountDialog onClose={() => setOpen(false)} /> : null;
};

beforeAll(stubDialogs);

let forgetCopy: MockInstance<typeof contentCopies.clear>;
const releases: (() => void)[] = [];

beforeEach(() => {
  resetSession(ANA);
  forgetCopy = vi.spyOn(contentCopies, 'clear').mockResolvedValue(null);
  const hold = accessRequests.hold;
  vi.spyOn(accessRequests, 'hold').mockImplementation(() => {
    const release = hold();
    releases.push(release);
    return release;
  });
});

afterEach(() => {
  releases.splice(0).forEach((release) => release());
  vi.restoreAllMocks();
});

function renderDeletion(replies: readonly (FakeReply | 'network-error')[]) {
  return renderWithReplies(<DeleteAccountDialog onClose={vi.fn()} />, replies);
}

async function deleteWith(user: AccountUser): Promise<void> {
  await typeInto(user, 'Tu contraseña', PASSWORD);
  await user.click(screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }));
  await user.click(screen.getByRole('button', { name: 'Borrar mi cuenta' }));
}

describe('deleting the account', () => {
  it('says what is deleted, that it cannot be undone and that it is not «Borrar todo»', () => {
    renderDeletion([]);
    const dialog = screen.getByRole('dialog', { name: 'Borrar tu cuenta' });
    expect(dialog).toHaveTextContent(
      'Se borra tu cuenta con todo lo que guardó en el servidor: el progreso, los intentos, el código y las importaciones. No se puede deshacer.',
    );
    expect(dialog).toHaveTextContent(
      'No es «Borrar todo» de Método, que borra tu progreso y conserva la cuenta.',
    );
    expect(dialog).toHaveTextContent('También se borra lo que tu cuenta guardó en este navegador.');
    expect(
      screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }),
    ).not.toBeChecked();
  });

  it('keeps the focus on the field when the server also has a general reason', async () => {
    const { user } = renderDeletion([
      errorReply(422, 'validation_failed', 'Hay datos que corregir.', {
        errors: { password: ['Falta la contraseña.'], other: ['Falta otro dato.'] },
      }),
    ]);
    await deleteWith(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Falta otro dato.');
    await waitFor(() => expect(screen.getByLabelText('Tu contraseña')).toHaveFocus());
  });

  it('opens on the password', async () => {
    renderDeletion([]);
    await waitFor(() => expect(screen.getByLabelText('Tu contraseña')).toHaveFocus());
  });

  it('sends nothing without the password and the box', async () => {
    const { user, calls } = renderDeletion([CONFIRMED, DELETED]);
    await user.click(screen.getByRole('button', { name: 'Borrar mi cuenta' }));
    expect(await screen.findByText('Completá este campo.')).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }),
    ).toHaveAccessibleDescription('Marcá la casilla para confirmar.');
    expect(
      screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }),
    ).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toHaveLength(0);
  });

  it('requires the password, and describes the dialog with what is deleted', async () => {
    renderDeletion([]);
    expect(screen.getByLabelText('Tu contraseña')).toHaveAttribute('aria-required', 'true');
    const dialog = screen.getByRole('dialog', { name: 'Borrar tu cuenta' });
    expect(dialog).toHaveAccessibleDescription(
      /^Se borra tu cuenta con todo lo que guardó.*También se borra lo que tu cuenta guardó en este navegador\.$/,
    );
  });

  it('confirms, deletes with X-Taller-User, shows the message of the server, and «Entendido» reloads', async () => {
    const { user, calls, reloadDocument } = renderDeletion([CONFIRMED, DELETED]);
    await deleteWith(user);
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent(DELETION);
    await waitFor(() => expect(result).toHaveFocus());
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /api/auth/confirm-password',
      'DELETE /api/me',
    ]);
    expect(calls[1]?.headers['x-taller-user']).toBe('41');
    expect(reloadDocument).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('says the same in its own words when the 202 brings no message', async () => {
    const { user } = renderDeletion([
      CONFIRMED,
      { status: 202, json: { data: { status: 'deleting' } } },
    ]);
    await deleteWith(user);
    expect(await screen.findByRole('status')).toHaveTextContent(DELETION);
  });

  it('uses its own words when the message of the 202 is empty', async () => {
    const empty = { status: 202, json: { data: { status: 'deleting' }, message: '' } };
    const { user } = renderDeletion([CONFIRMED, empty]);
    await deleteWith(user);
    expect(await screen.findByRole('status')).toHaveTextContent(DELETION);
  });

  it('reloads too when the dialog is closed after the deletion', async () => {
    const { user, reloadDocument } = renderDeletion([CONFIRMED, DELETED]);
    await deleteWith(user);
    await screen.findByRole('status');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('keeps the session of the only admin', async () => {
    const { user, reloadDocument } = renderDeletion([
      CONFIRMED,
      errorReply(409, 'last_admin', 'Tiene que quedar al menos un admin activo.'),
    ]);
    await deleteWith(user);
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('Tiene que quedar al menos un admin activo.');
    await waitFor(() => expect(notice).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Recargar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Borrar mi cuenta' })).toBeEnabled();
    expect(reloadDocument).not.toHaveBeenCalled();
  });

  it('waits for Retry-After after too many confirmations', async () => {
    const { user, calls } = renderDeletion([
      errorReply(429, 'too_many_requests', TOO_MANY, { headers: { 'Retry-After': '60' } }),
    ]);
    await deleteWith(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podés volver a intentar en 1 minuto.',
    );
    expect(screen.getByRole('button', { name: 'Borrar mi cuenta' })).toBeDisabled();
    expect(calls).toHaveLength(1);
  });

  it('asks for the password again when the confirmation expired before the deletion', async () => {
    const { user, calls } = renderDeletion([
      CONFIRMED,
      errorReply(423, 'password_confirmation_required', 'Confirmá tu contraseña para continuar.'),
    ]);
    await deleteWith(user);
    const field = screen.getByLabelText('Tu contraseña');
    await waitFor(() =>
      expect(field).toHaveAccessibleDescription('Confirmá tu contraseña para continuar.'),
    );
    await waitFor(() => expect(field).toHaveFocus());
    expect(calls).toHaveLength(2);
  });

  it('offers to reload when the page expired and the session is now another account', async () => {
    const { user, calls, reloadDocument } = renderDeletion([
      CONFIRMED,
      errorReply(419, 'csrf_token_mismatch', 'La página venció: recargala e intentá de nuevo.'),
      {
        status: 200,
        json: {
          user: { ...ANA, id: 7 },
          features: { passwordReset: false, registration: false },
          contentVersion: null,
          catalogs: [],
        },
      },
    ]);
    await deleteWith(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La página venció: recargala e intentá de nuevo.',
    );
    expect(calls.map((call) => call.path)).toEqual([
      '/api/auth/confirm-password',
      '/api/me',
      '/api/session',
    ]);
    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  function renderDeletionWithProgress(replies: readonly (FakeReply | 'network-error')[]) {
    const progress = {
      flushNow: vi.fn(async () => ({ kind: 'sent' as const })),
      afterSignOut: vi.fn(),
      forgetAccount: vi.fn(),
    };
    const rendered = renderWithReplies(
      <SignOutProgressContext value={progress}>
        <DeleteAccountDialog onClose={vi.fn()} />
      </SignOutProgressContext>,
      replies,
    );
    return { ...rendered, progress };
  }

  it('discards what the account kept in the browser once the deletion is confirmed', async () => {
    const { user, progress } = renderDeletionWithProgress([CONFIRMED, DELETED]);
    await deleteWith(user);
    await screen.findByRole('status');
    expect(progress.forgetAccount).toHaveBeenCalledOnce();
  });

  it.each([
    {
      when: 'the server refuses the deletion',
      replies: [CONFIRMED, errorReply(409, 'last_admin', 'Tiene que quedar otro admin.')],
      region: 'alert',
    },
    {
      when: 'nobody can say whether it happened',
      replies: [CONFIRMED, 'network-error', 'network-error'] as const,
      region: 'status',
    },
  ])('keeps it when $when', async ({ replies, region }) => {
    const { user, progress } = renderDeletionWithProgress(replies);
    await deleteWith(user);
    await screen.findByRole(region);
    expect(progress.forgetAccount).not.toHaveBeenCalled();
  });

  it('forgets the copy of the content when the deletion is accepted', async () => {
    const { user } = renderDeletion([CONFIRMED, DELETED]);
    await deleteWith(user);
    await screen.findByRole('status');
    expect(forgetCopy).toHaveBeenCalledOnce();
  });

  it('shows the message even when the copy cannot be forgotten, and still reloads', async () => {
    forgetCopy.mockRejectedValue(new Error('the store failed'));
    const { user, reloadDocument } = renderDeletion([CONFIRMED, DELETED]);
    await deleteWith(user);
    expect(await screen.findByRole('status')).toHaveTextContent(DELETION);
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('shows the message while the copy is being forgotten and reloads only after it', async () => {
    let finish: () => void = () => {};
    forgetCopy.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve(null);
      }),
    );
    const { user, reloadDocument } = renderDeletion([CONFIRMED, DELETED]);
    await deleteWith(user);
    expect(await screen.findByRole('status')).toHaveTextContent(DELETION);
    await user.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(reloadDocument).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('marks the password with its own text when it is wrong, and deletes nothing', async () => {
    const { user, calls } = renderDeletion([
      errorReply(422, 'auth_failed', 'El email o la contraseña no son correctos.'),
    ]);
    await deleteWith(user);
    const field = screen.getByLabelText('Tu contraseña');
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
    expect(field).toHaveAccessibleDescription('La contraseña no es correcta.');
    await waitFor(() => expect(field).toHaveFocus());
    expect(calls).toHaveLength(1);
    expect(forgetCopy).not.toHaveBeenCalled();
  });

  it('goes back to the password, and says that it is still to be done, after signing in again', async () => {
    const { user } = renderWithReplies(<DeleteAccountDialog onClose={vi.fn()} />, [
      errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
      { status: 200, json: { data: ANA } },
    ]);
    await deleteWith(user);
    await screen.findByRole('dialog', { name: 'Ingresá al taller' });
    await signInAgain(user, ANA.email, PASSWORD);
    await waitFor(() => expect(screen.getByLabelText('Tu contraseña')).toHaveFocus());
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ya volviste a ingresar. Si todavía querés hacerlo, volvé a intentarlo.',
    );
  });

  it('asks for the box again after signing in, so that one more Enter deletes nothing', async () => {
    const { user, calls } = renderWithReplies(<DeleteAccountDialog onClose={vi.fn()} />, [
      errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
      { status: 200, json: { data: ANA } },
      CONFIRMED,
      DELETED,
    ]);
    await deleteWith(user);
    await screen.findByRole('dialog', { name: 'Ingresá al taller' });
    await signInAgain(user, ANA.email, PASSWORD);
    await waitFor(() => expect(screen.getByLabelText('Tu contraseña')).toHaveFocus());
    const sent = calls.length;
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Marcá la casilla para confirmar.')).toBeInTheDocument();
    expect(calls).toHaveLength(sent);
  });

  it('sends once when the form is submitted twice before the button locks', async () => {
    const held = holdFirstReply([CONFIRMED, DELETED]);
    const dialog = <DeleteAccountDialog onClose={vi.fn()} />;
    const { user } = renderWithFetch(dialog, held.fetch, held.calls);
    await typeInto(user, 'Tu contraseña', PASSWORD);
    await user.click(screen.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }));
    const form = screen.getByLabelText('Tu contraseña').closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByRole('button', { name: 'Borrando…' });
    held.release();
    await screen.findByRole('status');
    expect(held.calls).toHaveLength(2);
  });

  it('cannot be closed from the DELETE until the server answers', async () => {
    const server = holdAt('/api/me', [CONFIRMED, DELETED]);
    const { user } = renderWithFetch(<ClosableDeletion />, server.fetch, server.calls);
    await deleteWith(user);
    await waitFor(() => expect(server.calls).toHaveLength(2));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Borrar tu cuenta' });
    const close = screen.getByRole('button', { name: 'Cerrar' });
    await waitFor(() => expect(close).toBeDisabled());
    const escape = new Event('cancel', { cancelable: true });
    act(() => {
      dialog.dispatchEvent(escape);
      dialog.close();
    });
    expect(escape.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
    await act(async () => server.release());
    expect(await screen.findByRole('status')).toHaveTextContent(DELETION);
    expect(close).toBeEnabled();
  });

  it('takes Escape away from the browser only while the server has not answered', async () => {
    const held = holdAt('/api/me', [CONFIRMED, DELETED]);
    const { user } = renderWithFetch(<ClosableDeletion />, held.fetch, held.calls);
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
    await deleteWith(user);
    await waitFor(() => expect(held.calls).toHaveLength(2));
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    expect(fireEvent.keyDown(document.body, { key: 'Tab' })).toBe(true);
    held.release();
    await screen.findByRole('status');
    await waitFor(() => expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true));
  });

  it('reloads on its own when the dialog went away before the deletion was accepted', async () => {
    const held = holdAt('/api/me', [CONFIRMED, DELETED]);
    const { user, reloadDocument } = renderWithFetch(<ClosableDeletion />, held.fetch, held.calls);
    await deleteWith(user);
    await waitFor(() => expect(held.calls).toHaveLength(2));
    cleanup();
    held.release();
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
    expect(forgetCopy).toHaveBeenCalledOnce();
  });

  it('can be closed again after the server refuses the deletion', async () => {
    const refused = errorReply(409, 'last_admin', 'Tiene que quedar al menos un admin activo.');
    const { user } = renderWithReplies(<ClosableDeletion />, [CONFIRMED, refused]);
    await deleteWith(user);
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('does not let another request ask to sign in over the deletion', async () => {
    const { user } = renderDeletion([CONFIRMED, DELETED]);
    await deleteWith(user);
    await screen.findByRole('status');
    act(() => {
      void requestSignIn();
    });
    expect(screen.queryByRole('dialog', { name: 'Ingresá al taller' })).toBeNull();
    accessRequests.finish(ANA);
  });

  it('says that it does not know when the answer is lost and nobody confirms it', async () => {
    const { user, reloadDocument } = renderDeletion([CONFIRMED, 'network-error', 'network-error']);
    await deleteWith(user);
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent(
      'No pudimos saber si el taller recibió el pedido: puede que tu cuenta ya se esté borrando. Recargá la página para comprobarlo.',
    );
    expect(forgetCopy).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Borrar mi cuenta' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('does not delete the account when the dialog closed while the password was being confirmed', async () => {
    const held = holdFirstReply([CONFIRMED, DELETED]);
    const { user } = renderWithFetch(<ClosableDeletion />, held.fetch, held.calls);
    await deleteWith(user);
    expect(await screen.findByRole('button', { name: 'Borrando…' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Borrar tu cuenta' })).toBeNull(),
    );
    await act(async () => {
      held.release();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(held.calls.map((call) => call.path)).toEqual(['/api/auth/confirm-password']);
    expect(forgetCopy).not.toHaveBeenCalled();
  });
});
