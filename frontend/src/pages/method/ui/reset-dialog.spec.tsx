import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRouteStore } from '../../../entities/guide';
import type { ResetRefusal } from '../../../features/progress-backup';
import { forgetRefusal } from '../model/held-refusal';
import { methodOpener, stubDialogElement } from './render-method';

const openMethod = methodOpener(createRouteStore);
stubDialogElement();

const ROUTE_KEY = 'taller-learning-v1';

const NO_REFUSAL: ResetRefusal = {
  passwordMessages: [],
  generalMessages: [],
  retryAfterSeconds: null,
  offerReload: false,
  clearPassword: false,
};
const RESET_DONE = 'Progreso reiniciado. Un nuevo comienzo.';
const PASSWORD = 'una contraseña larga';

afterEach(() => {
  vi.useRealTimers();
  forgetRefusal();
});

function holdReset(rig: ReturnType<typeof openMethod>): () => void {
  let release: () => void = () => undefined;
  rig.backup.hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  return () => release();
}

async function typePasswordAndConfirm(
  user: ReturnType<typeof userEvent.setup>,
): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
  const dialog = screen.getByRole('dialog', { name: '¿Borrar tu progreso?' });
  await user.type(within(dialog).getByLabelText('Tu contraseña'), PASSWORD);
  await user.click(within(dialog).getByRole('button', { name: 'Borrar todo' }));
  return dialog;
}

describe('the confirmation with the password', () => {
  it('shows the texts of L8 and the password field before the buttons', async () => {
    const user = userEvent.setup();
    openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const dialog = screen.getByRole('dialog', { name: '¿Borrar tu progreso?' });
    expect(dialog).toHaveTextContent(
      'Se borrarán los pasos, favoritos, notas, campaña, talleres de Sistemas y ejercicios del laboratorio de ambos lenguajes en este navegador y en tu cuenta. Podés exportarlos antes.',
    );
    expect(dialog).toHaveTextContent(
      'No se borran el historial de tus ejecuciones ni las copias que importaste: quedan en el servidor el tiempo que dice el aviso de privacidad. Para borrarlos, borrá tu cuenta desde «Tu cuenta».',
    );
    const field = within(dialog).getByLabelText('Tu contraseña');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'current-password');
    const keep = within(dialog).getByRole('button', { name: 'Conservar mi avance' });
    expect(field.compareDocumentPosition(keep) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('asks for the password before calling the feature', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Borrar todo' }));
    expect(await within(dialog).findByText('Completá este campo.')).toBeInTheDocument();
    expect(rig.backup.calls).toEqual([]);
  });

  it('sends the password, then saves, closes and announces, and focuses «Borrar mi progreso»', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const dialog = screen.getByRole('dialog');
    dialog.addEventListener('close', () => rig.events.push('close'));
    await user.type(within(dialog).getByLabelText('Tu contraseña'), PASSWORD);
    await user.click(within(dialog).getByRole('button', { name: 'Borrar todo' }));
    await vi.waitFor(() => expect(rig.events.at(-1)).toBe(`notify ${RESET_DONE}`));
    expect(rig.backup.confirmations).toEqual([
      { password: PASSWORD, signal: expect.any(AbortSignal) },
    ]);
    expect(rig.events).toEqual([`save ${ROUTE_KEY}`, 'close', `notify ${RESET_DONE}`]);
    expect(screen.getByRole('button', { name: 'Borrar mi progreso' })).toHaveFocus();
  });

  it('shows the wait and holds Esc, «Conservar mi avance» and the field while the request runs', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    const release = holdReset(rig);
    const dialog = await typePasswordAndConfirm(user);
    expect(await within(dialog).findByRole('button', { name: 'Borrando…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Conservar mi avance' })).toBeDisabled();
    expect(within(dialog).getByLabelText('Tu contraseña')).toHaveAttribute('readonly');
    await waitFor(() => expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false));
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    const escapeElsewhere = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    elsewhere.dispatchEvent(escapeElsewhere);
    expect(escapeElsewhere.defaultPrevented).toBe(false);
    elsewhere.remove();
    release();
    await vi.waitFor(() => expect(rig.events.at(-1)).toBe(`notify ${RESET_DONE}`));
  });

  it('Review Focus 4: a double click sends a single reset', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    const release = holdReset(rig);
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Tu contraseña'), PASSWORD);
    const confirm = within(dialog).getByRole('button', { name: 'Borrar todo' });
    // One act: both clicks land before React disables the button.
    await act(async () => {
      confirm.click();
      confirm.click();
    });
    release();
    await vi.waitFor(() => expect(rig.events.at(-1)).toBe(`notify ${RESET_DONE}`));
    expect(rig.backup.calls.filter((call) => call === 'resetAll')).toHaveLength(1);
  });

  it('keeps the confirmation open with the message on the password, without saving', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetOutcomes = [
      { refusal: { ...NO_REFUSAL, passwordMessages: ['La contraseña no es correcta.'] } },
    ];
    const dialog = await typePasswordAndConfirm(user);
    expect(await within(dialog).findByText('La contraseña no es correcta.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tu contraseña')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(rig.events).toEqual([]);
  });

  it('shows a general refusal in an alert and offers «Recargar»', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetOutcomes = [
      {
        refusal: {
          ...NO_REFUSAL,
          generalMessages: ['La sesión cambió de cuenta: recargá la página.'],
          offerReload: true,
        },
      },
    ];
    const dialog = await typePasswordAndConfirm(user);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'La sesión cambió de cuenta: recargá la página.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Recargar' }));
    expect(rig.events).toEqual(['reload']);
  });

  it('does not let «Borrar todo» be sent again before Retry-After ends', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const rig = openMethod();
    rig.backup.resetOutcomes = [
      {
        refusal: {
          ...NO_REFUSAL,
          generalMessages: ['Demasiados intentos. Esperá un momento antes de volver a probar.'],
          retryAfterSeconds: 60,
        },
      },
    ];
    const dialog = await typePasswordAndConfirm(user);
    await vi.waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Borrar todo' })).toBeDisabled(),
    );
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(within(dialog).getByRole('button', { name: 'Borrar todo' })).toBeEnabled();
  });

  it('empties the password after signing in again with the same account', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetOutcomes = [{ refusal: { ...NO_REFUSAL, clearPassword: true } }];
    const dialog = await typePasswordAndConfirm(user);
    await vi.waitFor(() => expect(within(dialog).getByLabelText('Tu contraseña')).toHaveValue(''));
    expect(within(dialog).getByLabelText('Tu contraseña')).toHaveFocus();
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('announces the failure notice when the server confirmed but a store could not delete', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetNotice =
      'No se pudo borrar todo el progreso guardado. Recargá la página y volvé a intentarlo.';
    await typePasswordAndConfirm(user);
    await vi.waitFor(() =>
      expect(rig.events.at(-1)).toBe(
        'notify No se pudo borrar todo el progreso guardado. Recargá la página y volvé a intentarlo.',
      ),
    );
  });

  it('keeps what was typed and focuses the password field when the password is refused', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetOutcomes = [
      { refusal: { ...NO_REFUSAL, passwordMessages: ['La contraseña no es correcta.'] } },
    ];
    const dialog = await typePasswordAndConfirm(user);
    const field = within(dialog).getByLabelText('Tu contraseña');
    await vi.waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveValue(PASSWORD);
    await vi.waitFor(() => expect(field).not.toHaveAttribute('readonly'));
  });

  it('keeps what was typed and focuses the alert of a general refusal, also the second time', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    const refusal = { ...NO_REFUSAL, generalMessages: ['No pudimos borrar tu progreso.'] };
    rig.backup.resetOutcomes = [{ refusal }, { refusal }];
    const dialog = await typePasswordAndConfirm(user);
    await vi.waitFor(() => expect(within(dialog).getByRole('alert')).toHaveFocus());
    expect(within(dialog).getByLabelText('Tu contraseña')).toHaveValue(PASSWORD);
    const release = holdReset(rig);
    await user.click(within(dialog).getByRole('button', { name: 'Borrar todo' }));
    expect(await within(dialog).findByRole('button', { name: 'Borrando…' })).toBeDisabled();
    release();
    await vi.waitFor(() => expect(within(dialog).getByRole('alert')).toHaveFocus());
    expect(rig.backup.confirmations.map((sent) => sent?.password)).toEqual([PASSWORD, PASSWORD]);
  });

  it('does not send while the Retry-After wait runs, with Enter or by submitting the form', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetOutcomes = [{ refusal: { ...NO_REFUSAL, retryAfterSeconds: 60 } }];
    const dialog = await typePasswordAndConfirm(user);
    await vi.waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Borrar todo' })).toBeDisabled(),
    );
    const field = within(dialog).getByLabelText('Tu contraseña');
    await user.type(field, '{Enter}');
    // requestSubmit() and some assistive tools skip the disabled button.
    await act(async () => {
      fireEvent.submit(field.closest('form') as HTMLFormElement);
    });
    expect(rig.backup.confirmations).toHaveLength(1);
  });

  it('keeps the rest of the Retry-After wait after closing and opening it again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const rig = openMethod();
    rig.backup.resetOutcomes = [{ refusal: { ...NO_REFUSAL, retryAfterSeconds: 60 } }];
    const dialog = await typePasswordAndConfirm(user);
    await vi.waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Borrar todo' })).toBeDisabled(),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Conservar mi avance' }));
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    expect(screen.getByRole('button', { name: 'Borrar todo' })).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByRole('button', { name: 'Borrar todo' })).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByRole('button', { name: 'Borrar todo' })).toBeEnabled();
  });

  it('shows the refusal of the wait again, with the time left, and opens clean once it is over', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const rig = openMethod();
    const tooMany = 'Demasiados intentos.';
    rig.backup.resetOutcomes = [
      {
        refusal: {
          ...NO_REFUSAL,
          generalMessages: [tooMany, 'Podés volver a intentar en 2 minutos.'],
          retryAfterSeconds: 90,
        },
      },
    ];
    const first = await typePasswordAndConfirm(user);
    await vi.waitFor(() => expect(within(first).getByRole('alert')).toHaveFocus());
    await user.click(within(first).getByRole('button', { name: 'Conservar mi avance' }));
    act(() => {
      vi.advanceTimersByTime(50_000);
    });
    const focused: EventTarget[] = [];
    const recordFocus = ({ target }: FocusEvent): void => void focused.push(target!);
    document.addEventListener('focusin', recordFocus);
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const alert = await screen.findByRole('alert');
    document.removeEventListener('focusin', recordFocus);
    expect(focused).not.toContain(alert);
    expect(alert).toHaveTextContent(tooMany);
    expect(alert).toHaveTextContent(/Podés volver a intentar en (39|40) segundos\./);
    expect(screen.getByLabelText('Tu contraseña')).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Borrar todo' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Conservar mi avance' }));
    act(() => {
      vi.advanceTimersByTime(45_000);
    });
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Borrar todo' })).toBeEnabled();
  });

  it('focuses the next refusal after a wait that was shown again on opening', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const rig = openMethod();
    const UNREACHABLE = 'El taller no responde.';
    rig.backup.resetOutcomes = [
      { refusal: { ...NO_REFUSAL, generalMessages: ['Esperá.'], retryAfterSeconds: 60 } },
      { refusal: { ...NO_REFUSAL, generalMessages: [UNREACHABLE] } },
    ];
    const first = await typePasswordAndConfirm(user);
    await vi.waitFor(() => expect(within(first).getByRole('alert')).toHaveFocus());
    await user.click(within(first).getByRole('button', { name: 'Conservar mi avance' }));
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    const confirm = screen.getByRole('button', { name: 'Borrar todo' });
    expect(confirm).toBeDisabled();
    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    const release = holdReset(rig);
    await user.type(screen.getByLabelText('Tu contraseña'), PASSWORD);
    await user.click(confirm);
    await act(async () => release());
    await vi.waitFor(() => expect(screen.getByRole('alert')).toHaveFocus());
    expect(screen.getByRole('alert')).toHaveTextContent(UNREACHABLE);
  });

  it('keeps the wait after leaving Método and coming back', async () => {
    const user = userEvent.setup();
    const rig = openMethod();
    rig.backup.resetOutcomes = [
      { refusal: { ...NO_REFUSAL, generalMessages: ['Esperá.'], retryAfterSeconds: 60 } },
    ];
    const dialog = await typePasswordAndConfirm(user);
    await within(dialog).findByRole('alert');
    rig.unmount();
    openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Esperá.');
    expect(screen.getByRole('button', { name: 'Borrar todo' })).toBeDisabled();
  });

  it('opens with an empty field after closing with a typed password', async () => {
    const user = userEvent.setup();
    openMethod();
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    expect(screen.getByLabelText('Tu contraseña')).toHaveFocus();
    await user.type(screen.getByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Conservar mi avance' }));
    await user.click(screen.getByRole('button', { name: 'Borrar mi progreso' }));
    expect(screen.getByLabelText('Tu contraseña')).toHaveValue('');
  });
});

describe('leaving Método while the reset runs', () => {
  const EPOCH_MOVED = 'Tu progreso de la cuenta se acaba de borrar desde otra pestaña.';

  async function leaveWhileRunning(refusal?: ResetRefusal) {
    const user = userEvent.setup();
    const rig = openMethod();
    if (refusal !== undefined) rig.backup.resetOutcomes = [{ refusal }];
    const release = holdReset(rig);
    await typePasswordAndConfirm(user);
    const signal = rig.backup.confirmations[0]?.signal;
    expect(signal?.aborted).toBe(false);
    rig.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => release());
    return rig;
  }

  it('redraws the view that is open and then announces what was deleted', async () => {
    const rig = await leaveWhileRunning();
    expect(rig.events).toEqual([`save ${ROUTE_KEY}`, 'redraw', `notify ${RESET_DONE}`]);
  });

  it('announces the messages of a refusal without redrawing', async () => {
    const rig = await leaveWhileRunning({ ...NO_REFUSAL, generalMessages: [EPOCH_MOVED] });
    expect(rig.events).toEqual([`notify ${EPOCH_MOVED}`]);
  });

  it('announces the message of the password field too', async () => {
    const rig = await leaveWhileRunning({
      ...NO_REFUSAL,
      passwordMessages: ['La contraseña no es correcta.'],
    });
    expect(rig.events).toEqual(['notify La contraseña no es correcta.']);
  });

  it('says that nothing was deleted when the session had expired', async () => {
    const rig = await leaveWhileRunning({ ...NO_REFUSAL, clearPassword: true });
    expect(rig.events).toEqual(['notify No se borró nada: tu sesión había vencido.']);
  });

  it('says nothing for a refusal without messages', async () => {
    const rig = await leaveWhileRunning(NO_REFUSAL);
    expect(rig.events).toEqual([]);
  });
});
