import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { OtherAccountExitContext } from '../../../features/sign-in';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSession, stubDialogs } from '../../../features/sign-in/ui/render-access';
import ChangePasswordDialog from './ChangePasswordDialog';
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

const CURRENT = 'una frase larga para el taller';
const NEW_PASSWORD = 'otra frase larga para cambiar';
const CHANGED = 'Tu contraseña cambió. Cerramos tus otras sesiones; esta sigue abierta.';
const CHANGE_ACCEPTED = { status: 200, json: { data: ANA } };
const UNKNOWN =
  'Puede que el cambio se haya hecho igual: si tu contraseña actual ya no sirve, probá con la nueva.';
const TOO_MANY = 'Demasiados intentos. Esperá un momento antes de volver a probar.';

beforeAll(stubDialogs);

beforeEach(() => {
  resetSession(ANA);
});

async function fillChange(
  user: AccountUser,
  password = NEW_PASSWORD,
  confirmation = password,
): Promise<void> {
  await typeInto(user, 'Contraseña actual', CURRENT);
  await typeInto(user, 'Contraseña nueva', password);
  await typeInto(user, 'Repetí la contraseña nueva', confirmation);
}

async function changeTo(
  user: AccountUser,
  password = NEW_PASSWORD,
  confirmation = password,
): Promise<void> {
  await fillChange(user, password, confirmation);
  await user.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
}

const dialog = (onClose = vi.fn()) => <ChangePasswordDialog onClose={onClose} />;

describe('changing the password', () => {
  it('sends the three fields with X-Taller-User and says that this session goes on', async () => {
    const onClose = vi.fn();
    const { user, calls } = renderWithReplies(dialog(onClose), [CHANGE_ACCEPTED]);
    await changeTo(user);
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent(CHANGED);
    await waitFor(() => expect(result).toHaveFocus());
    expect(screen.queryByLabelText('Contraseña actual')).toBeNull();
    expect(calls[0]).toMatchObject({
      method: 'PUT',
      path: '/api/me/password',
      body: {
        current_password: CURRENT,
        password: NEW_PASSWORD,
        password_confirmation: NEW_PASSWORD,
      },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('marks the current password with its own text when the server refuses it', async () => {
    const { user } = renderWithReplies(dialog(), [
      errorReply(422, 'auth_failed', 'El email o la contraseña no son correctos.'),
    ]);
    await changeTo(user);
    const current = screen.getByLabelText('Contraseña actual');
    await waitFor(() => expect(current).toHaveAttribute('aria-invalid', 'true'));
    expect(current).toHaveAccessibleDescription('La contraseña actual no es correcta.');
    await waitFor(() => expect(current).toHaveFocus());
    expect(screen.queryByText('El email o la contraseña no son correctos.')).toBeNull();
  });

  it('puts on the new password the confirmation that the server refuses', async () => {
    const { user } = renderWithReplies(dialog(), [
      errorReply(422, 'validation_failed', 'Hay datos que corregir.', {
        errors: { password: ['La confirmación de contraseña no coincide.'] },
      }),
    ]);
    await changeTo(user);
    const fresh = screen.getByLabelText('Contraseña nueva');
    await waitFor(() => expect(fresh).toHaveAttribute('aria-invalid', 'true'));
    expect(fresh).toHaveAccessibleDescription(/La confirmación de contraseña no coincide\./);
    expect(screen.getByLabelText('Repetí la contraseña nueva')).not.toHaveAttribute('aria-invalid');
  });

  it('shows every reason of the policy on the new password', async () => {
    const { user } = renderWithReplies(dialog(), [
      errorReply(422, 'validation_failed', 'Hay datos que corregir.', {
        errors: {
          password: ['Es una contraseña muy usada: elegí otra.', 'No puede contener tu nombre.'],
        },
      }),
    ]);
    await changeTo(user);
    expect(await screen.findByText('Es una contraseña muy usada: elegí otra.')).toBeInTheDocument();
    expect(screen.getByText('No puede contener tu nombre.')).toBeInTheDocument();
  });

  it('sends nothing with a short new password or a confirmation that does not match', async () => {
    const { user, calls } = renderWithReplies(dialog(), [CHANGE_ACCEPTED]);
    await changeTo(user, 'a'.repeat(14), 'b'.repeat(15));
    expect(await screen.findByText('Tiene que tener al menos 15 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('La confirmación de la contraseña no coincide.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it.each([`${'a'.repeat(14)}a\u0301`, `${'a'.repeat(63)}a\u0301`])(
    'sends %j, which has 15 or 64 characters after NFC',
    async (password) => {
      const { user, calls } = renderWithReplies(dialog(), [CHANGE_ACCEPTED]);
      await changeTo(user, password);
      await screen.findByRole('status');
      expect(calls[0]?.body).toMatchObject({ password, password_confirmation: password });
    },
  );

  it('refuses 65 characters after NFC, which are 66 UTF-16 units', async () => {
    const { user, calls } = renderWithReplies(dialog(), [CHANGE_ACCEPTED]);
    await changeTo(user, `${'a'.repeat(64)}a\u0301`);
    expect(await screen.findByText('Puede tener hasta 64 caracteres.')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('waits for Retry-After before letting the button send again', async () => {
    const { user } = renderWithReplies(dialog(), [
      errorReply(429, 'too_many_requests', TOO_MANY, { headers: { 'Retry-After': '60' } }),
    ]);
    await changeTo(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(TOO_MANY);
    expect(alert).toHaveTextContent('Podés volver a intentar en 1 minuto.');
    expect(screen.getByRole('button', { name: 'Cambiar la contraseña' })).toBeDisabled();
  });

  it('keeps the button busy while the server answers and sends once', async () => {
    const held = holdFirstReply([CHANGE_ACCEPTED]);
    const { user } = renderWithFetch(dialog(), held.fetch, held.calls);
    await fillChange(user);
    await user.dblClick(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
    expect(await screen.findByRole('button', { name: 'Cambiando la contraseña…' })).toBeDisabled();
    held.release();
    await screen.findByRole('status');
    expect(held.calls).toHaveLength(1);
  });

  it('sends once when the form is submitted twice before the button locks', async () => {
    const held = holdFirstReply([CHANGE_ACCEPTED]);
    const { user } = renderWithFetch(dialog(), held.fetch, held.calls);
    await fillChange(user);
    const form = screen.getByLabelText('Contraseña actual').closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByRole('button', { name: 'Cambiando la contraseña…' });
    held.release();
    await screen.findByRole('status');
    expect(held.calls).toHaveLength(1);
  });

  it('asks to sign in again after a 401 and keeps what was typed when the same account comes back', async () => {
    const { user, calls, reloadDocument } = renderWithReplies(dialog(), [
      errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
      { status: 200, json: { data: ANA } },
      CHANGE_ACCEPTED,
    ]);
    await changeTo(user);
    await screen.findByRole('dialog', { name: 'Ingresá al taller' });
    await signInAgain(user, ANA.email, CURRENT);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Ingresá al taller' })).toBeNull(),
    );
    const current = screen.getByLabelText('Contraseña actual');
    await waitFor(() => expect(current).toHaveFocus());
    expect(current).toHaveValue(CURRENT);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ya volviste a ingresar. Si todavía querés hacerlo, volvé a intentarlo.',
    );
    await user.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
    expect(await screen.findByRole('status')).toHaveTextContent(CHANGED);
    expect(calls.map((call) => call.path)).toEqual([
      '/api/me/password',
      '/api/auth/login',
      '/api/me/password',
    ]);
    expect(reloadDocument).not.toHaveBeenCalled();
  });

  it('reloads the document when another account signs in after a 401', async () => {
    const beto = { ...ANA, id: 7, name: 'Beto Gómez', email: 'beto@x.com' };
    const leave = vi.fn();
    const { user } = renderWithReplies(
      <OtherAccountExitContext value={leave}>{dialog()}</OtherAccountExitContext>,
      [
        errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
        { status: 200, json: { data: beto } },
      ],
    );
    await changeTo(user);
    await screen.findByRole('dialog', { name: 'Ingresá al taller' });
    await signInAgain(user, beto.email, CURRENT);
    await waitFor(() => expect(leave).toHaveBeenCalledOnce());
  });

  it.each([
    [409, 'account_mismatch', 'La sesión cambió de cuenta: recargá la página.'],
    [
      403,
      'account_disabled',
      'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
    ],
  ])('shows the message of a %i %s and offers to reload', async (status, code, message) => {
    const { user, reloadDocument } = renderWithReplies(dialog(), [
      errorReply(status, code, message),
    ]);
    await changeTo(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it.each([
    ['the network fails', 'network-error' as const],
    ['the server fails', errorReply(500, 'server_error', 'Algo salió mal.')],
    ['the answer is not of the API', { status: 200, text: '<html>' }],
  ])('warns that the password may have changed when %s', async (_name, reply) => {
    const { user } = renderWithReplies(dialog(), [reply]);
    await changeTo(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(UNKNOWN);
  });

  it('does not doubt a change that the server refused', async () => {
    const { user } = renderWithReplies(dialog(), [errorReply(429, 'too_many_requests', TOO_MANY)]);
    await changeTo(user);
    expect(await screen.findByRole('alert')).not.toHaveTextContent(UNKNOWN);
  });

  it('cannot be closed while the server changes the password', async () => {
    const onClose = vi.fn();
    const server = holdAt('/api/me/password', [CHANGE_ACCEPTED]);
    const { user } = renderWithFetch(dialog(onClose), server.fetch, server.calls);
    await changeTo(user);
    const modal = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Cambiar la contraseña' });
    const close = screen.getByRole('button', { name: 'Cerrar' });
    await waitFor(() => expect(close).toBeDisabled());
    const escape = new Event('cancel', { cancelable: true });
    act(() => {
      modal.dispatchEvent(escape);
      modal.close();
    });
    expect(escape.defaultPrevented).toBe(true);
    expect(modal.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => server.release());
    await screen.findByRole('status');
    expect(close).toBeEnabled();
  });

  it('requires the three passwords, and says so on each one left empty', async () => {
    const { user, calls } = renderWithReplies(dialog(), [CHANGE_ACCEPTED]);
    await user.click(screen.getByRole('button', { name: 'Cambiar la contraseña' }));
    for (const label of ['Contraseña actual', 'Contraseña nueva', 'Repetí la contraseña nueva']) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute('aria-required', 'true');
      await waitFor(() => expect(field).toHaveAccessibleDescription(/Completá este campo\./));
    }
    expect(calls).toHaveLength(0);
  });

  it('puts the focus on the general notice', async () => {
    const { user } = renderWithReplies(dialog(), ['network-error']);
    await changeTo(user);
    const notice = await screen.findByRole('alert');
    await waitFor(() => expect(notice).toHaveFocus());
  });
});
