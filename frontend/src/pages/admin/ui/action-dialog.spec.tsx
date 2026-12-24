import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRef, useState } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { accessRequests } from '../../../features/sign-in';
import type { FetchLike } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import type { ActionResult, DialogStart, InviteEntry } from '../model/types';
import ActionDialog from './ActionDialog';
import { OLGA, renderAdmin, renderWithFetch, signInAs, stubDialogs } from './render-admin';
import useActionDialog from './use-action-dialog';

const LOCKED = {
  kind: 'failed',
  failure: {
    kind: 'response',
    status: 423,
    code: 'password_confirmation_required',
    message: 'Confirmá tu contraseña para continuar.',
    fieldErrors: {},
    retryAfterSeconds: null,
  },
} as const satisfies ActionResult;
const CONFIRM: DialogStart = {
  kind: 'confirm',
  title: '¿Deshabilitar la cuenta de Ana Pérez?',
  confirmation: {
    body: ['No va a poder entrar.'],
    confirmLabel: 'Deshabilitar',
    pendingLabel: 'Deshabilitando…',
  },
};
const BETO: InviteEntry = {
  email: 'beto@x.com',
  result: 'created',
  link: {
    email: 'beto@x.com',
    url: 'http://localhost:8080/#invitacion=b',
    expiresAt: '2026-10-12T12:00:00.000Z',
  },
};
const CARLA: InviteEntry = {
  email: 'carla@x.com',
  result: 'renewed',
  link: {
    email: 'carla@x.com',
    url: 'http://localhost:8080/#invitacion=c',
    expiresAt: '2026-10-12T12:00:00.000Z',
  },
};
const PASSWORD = 'una frase larga para el taller';

function dialogWith(start: DialogStart, send: () => Promise<ActionResult>, onFinish = vi.fn()) {
  return (
    <ActionDialog
      adminId={OLGA.id}
      start={start}
      notFoundMessage="Esa cuenta ya no existe."
      send={send}
      onFinish={onFinish}
    />
  );
}

vi.mock('../../../shared/lib/reload-document', () => ({ reloadDocument: vi.fn() }));

beforeAll(stubDialogs);
beforeEach(() => signInAs());

describe('the reconfirmed password', () => {
  it('asks for it on a 423 in the same dialog and repeats the action exactly once', async () => {
    const send = vi
      .fn<() => Promise<ActionResult>>()
      .mockResolvedValueOnce(LOCKED)
      .mockResolvedValueOnce({ kind: 'done' });
    const onFinish = vi.fn();
    const { user, calls } = renderAdmin(dialogWith(CONFIRM, send, onFinish), [
      { status: 201, json: {} },
    ]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await waitFor(() =>
      expect(
        screen.getByRole('dialog', { name: 'Confirmá tu contraseña para seguir' }),
      ).toBeInTheDocument(),
    );
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(calls[0]).toMatchObject({
      path: '/api/auth/confirm-password',
      body: { password: PASSWORD },
    });
    expect(calls[0]?.headers['x-taller-user']).toBe('1');
    expect(onFinish).toHaveBeenCalledWith('done');
  });

  it('marks the field when the password is wrong and does not repeat the action', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const { user } = renderAdmin(dialogWith(CONFIRM, send), [
      {
        status: 422,
        json: { message: 'El email o la contraseña no son correctos.', code: 'auth_failed' },
      },
    ]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.type(await screen.findByLabelText('Tu contraseña'), 'otra');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Tu contraseña')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByText('La contraseña no es correcta.')).toBeInTheDocument();
    expect(send).toHaveBeenCalledOnce();
  });

  it('makes no change when the password is cancelled', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const onFinish = vi.fn();
    const { user } = renderAdmin(dialogWith(CONFIRM, send, onFinish), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onFinish).toHaveBeenCalledWith('unchanged');
    expect(send).toHaveBeenCalledOnce();
  });

  it('does not send the action when the dialog closed while the password was being confirmed', async () => {
    const pending: { answer?: (response: Response) => void } = {};
    const fetch: FetchLike = () =>
      new Promise((resolve) => {
        pending.answer = resolve;
      });
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const onFinish = vi.fn();
    const user = renderWithFetch(dialogWith(CONFIRM, send, onFinish), fetch);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await vi.waitFor(() => expect(pending.answer).toBeDefined());
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onFinish).toHaveBeenCalledWith('unchanged');
    pending.answer?.(new Response('{}', { status: 201 }));
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Confirmar' })).toBeEnabled());
    expect(send).toHaveBeenCalledOnce();
  });

  it('shows the message of a second 423 instead of asking again', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const { user } = renderAdmin(dialogWith(CONFIRM, send), [{ status: 201, json: {} }]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Confirmá tu contraseña para continuar.',
    );
    expect(screen.queryByLabelText('Tu contraseña')).toBeNull();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('shows a second 423 of a batch here, and hands nothing back to the form', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const handBack = vi.fn();
    const batch: DialogStart = {
      kind: 'send',
      title: 'Crear las invitaciones',
      pendingLabel: 'Creando…',
      handBack,
    };
    const { user } = renderAdmin(dialogWith(batch, send), [{ status: 201, json: {} }]);
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Confirmá tu contraseña para continuar.',
    );
    expect(handBack).not.toHaveBeenCalled();
  });
});

describe('while the action is on its way', () => {
  it('keeps the button busy and sends once on a double click', async () => {
    const pending: { answer?: (result: ActionResult) => void } = {};
    const send = vi.fn<() => Promise<ActionResult>>(
      () =>
        new Promise((resolve) => {
          pending.answer = resolve;
        }),
    );
    const onFinish = vi.fn();
    const { user } = renderAdmin(dialogWith(CONFIRM, send, onFinish), []);
    await user.dblClick(screen.getByRole('button', { name: 'Deshabilitar' }));
    expect(screen.getByRole('button', { name: 'Deshabilitando…' })).toBeDisabled();
    expect(send).toHaveBeenCalledOnce();
    pending.answer?.({ kind: 'done' });
    await vi.waitFor(() => expect(onFinish).toHaveBeenCalledWith('done'));
  });

  it('sends once when two clicks land before the button turns busy', async () => {
    const send = vi.fn<() => Promise<ActionResult>>(() => new Promise(() => {}));
    renderAdmin(dialogWith(CONFIRM, send), []);
    const button = screen.getByRole('button', { name: 'Deshabilitar' });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(button).toBeDisabled());
    expect(send).toHaveBeenCalledOnce();
  });

  it('confirms the password once when the form is submitted twice in a row', async () => {
    const send = vi
      .fn<() => Promise<ActionResult>>()
      .mockResolvedValueOnce(LOCKED)
      .mockResolvedValueOnce({ kind: 'done' });
    const onFinish = vi.fn();
    const { user, calls } = renderAdmin(dialogWith(CONFIRM, send, onFinish), [
      { status: 201, json: {} },
    ]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    const button = screen.getByRole('button', { name: 'Confirmar' });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(onFinish).toHaveBeenCalledWith('done'));
    expect(calls).toHaveLength(1);
  });

  it('ignores Esc and reopens when the browser forces it closed', async () => {
    const send = vi.fn<() => Promise<ActionResult>>(() => new Promise(() => {}));
    const onFinish = vi.fn();
    const { user } = renderAdmin(dialogWith(CONFIRM, send, onFinish), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    act(() => dialog.close());
    await waitFor(() => expect(dialog.open).toBe(true));
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('takes every Esc and stays open', async () => {
    const send = vi.fn<() => Promise<ActionResult>>(() => new Promise(() => {}));
    const onFinish = vi.fn();
    const { user } = renderAdmin(dialogWith(CONFIRM, send, onFinish), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    for (let press = 0; press < 7; press += 1)
      expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(false);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('waits for Retry-After before letting the password be sent again', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const { user } = renderAdmin(dialogWith(CONFIRM, send), [
      {
        status: 429,
        headers: { 'Retry-After': '120' },
        json: {
          message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
          code: 'too_many_requests',
        },
      },
    ]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podés volver a intentar en 2 minutos.',
    );
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
    expect(send).toHaveBeenCalledOnce();
  });
});

describe('a failed action', () => {
  const failed = (status: number, code: string, message: string) => () =>
    Promise.resolve<ActionResult>({
      kind: 'failed',
      failure: { ...LOCKED.failure, status, code, message },
    });

  it('ends as signed out on a 401', async () => {
    const onFinish = vi.fn();
    const send = failed(401, 'unauthenticated', 'Tenés que ingresar.');
    const { user } = renderAdmin(dialogWith(CONFIRM, send, onFinish), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await waitFor(() => expect(onFinish).toHaveBeenCalledWith('signed-out'));
  });

  it('explains a 403 and offers to reload instead of confirming again', async () => {
    const send = failed(403, 'forbidden', 'No tenés permiso para hacer eso.');
    const { user } = renderAdmin(dialogWith(CONFIRM, send), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No tenés permiso para hacer eso.');
    expect(alert).toHaveTextContent(
      'Puede que tu cuenta ya no tenga el rol de admin. Recargá la página.',
    );
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deshabilitar' })).toBeNull();
  });
});

describe('the password step when the session is of another account', () => {
  it('offers «Recargar» and no way to send the password again', async () => {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const { user } = renderAdmin(dialogWith(CONFIRM, send), [
      {
        status: 409,
        json: {
          message: 'La sesión cambió de cuenta: recargá la página.',
          code: 'account_mismatch',
        },
      },
    ]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await user.type(await screen.findByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    const alert = await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull();
    await user.click(within(alert).getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalled();
  });
});

describe('the focus after the dialog', () => {
  const Opener = ({ send }: { readonly send: () => Promise<ActionResult> }) => {
    const fallbackRef = useRef<HTMLHeadingElement>(null);
    const [notice, setNotice] = useState('');
    const actions = useActionDialog(OLGA.id, fallbackRef, setNotice);
    return (
      <>
        <h3 ref={fallbackRef} tabIndex={-1}>
          Cuentas
        </h3>
        <p role="status">{notice}</p>
        <button
          type="button"
          onClick={(event) =>
            actions.open(
              { start: CONFIRM, notFoundMessage: 'Esa cuenta ya no existe.', send },
              event.currentTarget,
            )
          }
        >
          Deshabilitar a Ana Pérez
        </button>
        {actions.dialog === null ? null : (
          <ActionDialog adminId={OLGA.id} {...actions.dialog} onFinish={actions.finish} />
        )}
      </>
    );
  };

  it('closes, says nothing changed and then asks to sign in again on a 401', async () => {
    const send = () =>
      Promise.resolve<ActionResult>({
        kind: 'failed',
        failure: { ...LOCKED.failure, status: 401, code: 'unauthenticated' },
      });
    const { user } = renderAdmin(<Opener send={send} />, []);
    const opener = screen.getByRole('button', { name: 'Deshabilitar a Ana Pérez' });
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('No se hizo ningún cambio.');
    await waitFor(() => expect(opener).toHaveFocus());
    expect(accessRequests.current()).toMatchObject({ reason: 'expired' });
    accessRequests.finish(OLGA);
  });
});

describe('the keyboard', () => {
  it('cancels a confirmation with Esc and leaves other keys alone', async () => {
    const onFinish = vi.fn();
    renderAdmin(dialogWith(CONFIRM, vi.fn(), onFinish), []);
    expect(fireEvent.keyDown(document, { key: 'Enter' })).toBe(true);
    expect(onFinish).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(false);
    await waitFor(() => expect(onFinish).toHaveBeenCalledWith('cancelled'));
  });
});

describe('the links', () => {
  const BATCH: DialogStart = {
    kind: 'send',
    title: 'Crear las invitaciones',
    pendingLabel: 'Creando…',
    handBack: () => {},
  };

  async function renderLinks(entries: readonly InviteEntry[], onFinish = vi.fn()) {
    const send = () => Promise.resolve<ActionResult>({ kind: 'links', entries });
    const rendered = renderAdmin(dialogWith(BATCH, send, onFinish), []);
    await screen.findByRole('button', { name: 'Listo' });
    return rendered;
  }

  it('asks before closing while links are on screen, with Esc and with «Listo»', async () => {
    const onFinish = vi.fn();
    const { user } = await renderLinks([BETO, CARLA], onFinish);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(screen.getByText('¿Cerrar? Los enlaces no se vuelven a mostrar.')).toBeInTheDocument();
    const back = screen.getByRole('button', { name: 'Volver' });
    await waitFor(() => expect(back).toHaveFocus());
    await user.click(back);
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(onFinish).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cerrar igual' }));
    expect(onFinish).toHaveBeenCalledWith('done');
  });

  const WARNING = '¿Cerrar? Los enlaces no se vuelven a mostrar.';
  const pressEscape = (init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(document, { key: 'Escape', ...init });

  it('never loses the links, however many times Esc is pressed', async () => {
    const onFinish = vi.fn();
    await renderLinks([BETO, CARLA], onFinish);
    for (let press = 1; press <= 7; press += 1) {
      expect(pressEscape()).toBe(false);
      await waitFor(() => expect(screen.queryByText(WARNING) !== null).toBe(press % 2 === 1));
    }
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('does not count the repetitions of a key held down', async () => {
    await renderLinks([BETO, CARLA]);
    pressEscape();
    await waitFor(() => expect(screen.getByText(WARNING)).toBeInTheDocument());
    for (let repeat = 0; repeat < 7; repeat += 1) expect(pressEscape({ repeat: true })).toBe(false);
    expect(screen.getByText(WARNING)).toBeInTheDocument();
  });

  it('closes at once when there is no link to lose', async () => {
    const onFinish = vi.fn();
    const { user } = await renderLinks(
      [{ email: 'ana@x.com', result: 'user_exists', link: null }],
      onFinish,
    );
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(onFinish).toHaveBeenCalledWith('done');
  });

  const copyButton = (email: string) =>
    screen.getByRole('button', { name: `Copiar el enlace de ${email}` });
  const copyAllButton = () => screen.getByRole('button', { name: 'Copiar todos los enlaces' });
  const statusTexts = () => screen.getAllByRole('status').map((status) => status.textContent);

  it('says next to the button used which link was copied', async () => {
    const { user } = await renderLinks([BETO, CARLA]);
    await user.click(copyButton('beto@x.com'));
    expect(await navigator.clipboard.readText()).toBe('http://localhost:8080/#invitacion=b');
    await waitFor(() =>
      expect(
        within(copyButton('beto@x.com').closest('li') as HTMLElement).getByRole('status'),
      ).toHaveTextContent('Copiado: beto@x.com.'),
    );
    await user.click(copyButton('carla@x.com'));
    await waitFor(() => expect(statusTexts().filter(Boolean)).toEqual(['Copiado: carla@x.com.']));
  });

  it('copies all of them, one line per invitation, and says how many', async () => {
    const { user } = await renderLinks([BETO, CARLA]);
    await user.click(copyAllButton());
    expect(await navigator.clipboard.readText()).toBe(
      'beto@x.com\thttp://localhost:8080/#invitacion=b\ncarla@x.com\thttp://localhost:8080/#invitacion=c',
    );
    await waitFor(() => expect(statusTexts().filter(Boolean)).toEqual(['Copiamos los 2 enlaces.']));
    const notice = screen.getByText('Copiamos los 2 enlaces.');
    expect(copyAllButton().parentElement?.previousElementSibling).toContainElement(notice);
  });

  it('announces the same copy again', async () => {
    const { user } = await renderLinks([BETO, CARLA]);
    await user.click(copyButton('beto@x.com'));
    const first = await screen.findByText('Copiado: beto@x.com.');
    await user.click(copyButton('beto@x.com'));
    await waitFor(() => expect(screen.getByText('Copiado: beto@x.com.')).not.toBe(first));
  });

  it('offers no «copy all» for a single link and does not let the link be edited', async () => {
    await renderLinks([BETO]);
    expect(screen.queryByRole('button', { name: 'Copiar todos los enlaces' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Enlace de beto@x.com' })).toHaveAttribute(
      'readonly',
    );
  });

  it('leaves the link selected and says how to copy it when there is no clipboard', async () => {
    const { user } = await renderLinks([BETO, CARLA]);
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    await user.click(copyButton('beto@x.com'));
    await waitFor(() =>
      expect(statusTexts().filter(Boolean)).toEqual([
        'No pudimos copiar: seleccioná el enlace y copialo a mano.',
      ]),
    );
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Enlace de beto@x.com' });
    await waitFor(() => expect(field).toHaveFocus());
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length]);
  });

  it('counts a close forced by the browser as «Cerrar igual»', async () => {
    const onFinish = vi.fn();
    await renderLinks([BETO, CARLA], onFinish);
    fireEvent(screen.getByRole('dialog'), new Event('close'));
    expect(onFinish).toHaveBeenCalledWith('done');
  });
});

describe('the dialog keeps its own events and state', () => {
  const failed = (status: number, code: string, message: string): ActionResult => ({
    kind: 'failed',
    failure: { ...LOCKED.failure, status, code, message },
  });

  async function reachPassword(replies: Parameters<typeof renderAdmin>[1], onFinish = vi.fn()) {
    const send = vi.fn<() => Promise<ActionResult>>().mockResolvedValue(LOCKED);
    const { user } = renderAdmin(dialogWith(CONFIRM, send, onFinish), replies);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await screen.findByLabelText('Tu contraseña');
    return { user, send };
  }

  const submitPassword = async (user: ReturnType<typeof renderAdmin>['user']) => {
    await user.type(screen.getByLabelText('Tu contraseña'), PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
  };

  it('ignores the cancel and close of what is inside it', () => {
    const onFinish = vi.fn();
    renderAdmin(dialogWith(CONFIRM, vi.fn(), onFinish), []);
    const inside = screen.getByRole('button', { name: 'Cancelar' });
    expect(fireEvent(inside, new Event('cancel', { bubbles: true, cancelable: true }))).toBe(true);
    fireEvent(inside, new Event('close', { bubbles: true }));
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('holds the cancel of the browser and ends only once', () => {
    const onFinish = vi.fn();
    renderAdmin(dialogWith(CONFIRM, vi.fn(), onFinish), []);
    const dialog = screen.getByRole('dialog');
    expect(fireEvent(dialog, new Event('cancel', { cancelable: true }))).toBe(false);
    fireEvent(dialog, new Event('close'));
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it('focuses its title again when the step changes', async () => {
    await reachPassword([]);
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Confirmá tu contraseña para seguir' }),
      ).toHaveFocus(),
    );
  });

  it('drops the old failure while it tries again', async () => {
    const send = vi
      .fn<() => Promise<ActionResult>>()
      .mockResolvedValueOnce(failed(500, 'server_error', 'Algo falló.'))
      .mockReturnValue(new Promise(() => {}));
    const { user } = renderAdmin(dialogWith(CONFIRM, send), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('reloads when the account was disabled', async () => {
    vi.mocked(reloadDocument).mockClear();
    const send = () => Promise.resolve(failed(403, 'account_disabled', 'No.'));
    const { user } = renderAdmin(dialogWith(CONFIRM, send), []);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('says for how long the password will not be asked again', async () => {
    await reachPassword([]);
    expect(
      screen.getByText('Durante 15 minutos no te la vamos a volver a pedir.'),
    ).toBeInTheDocument();
  });

  it('asks for a password before sending it', async () => {
    const { user } = await reachPassword([]);
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Tu contraseña')).toHaveAttribute('aria-invalid', 'true'),
    );
  });

  it('ends as signed out when confirming the password answers 401', async () => {
    const onFinish = vi.fn();
    const { user } = await reachPassword(
      [{ status: 401, json: { message: 'Tenés que ingresar.', code: 'unauthenticated' } }],
      onFinish,
    );
    await submitPassword(user);
    await waitFor(() => expect(onFinish).toHaveBeenCalledWith('signed-out'));
  });

  it('reloads when confirming the password says the account was disabled', async () => {
    vi.mocked(reloadDocument).mockClear();
    const { user } = await reachPassword([
      { status: 403, json: { message: 'No.', code: 'account_disabled' } },
    ]);
    await submitPassword(user);
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
  });

  it('stays busy, without a way to cancel, until the repeated action answers', async () => {
    const send = vi
      .fn<() => Promise<ActionResult>>()
      .mockResolvedValueOnce(LOCKED)
      .mockReturnValue(new Promise(() => {}));
    const { user } = renderAdmin(dialogWith(CONFIRM, send), [{ status: 201, json: {} }]);
    await user.click(screen.getByRole('button', { name: 'Deshabilitar' }));
    await screen.findByLabelText('Tu contraseña');
    await submitPassword(user);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Confirmando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });

  it('says nothing when a confirmation is cancelled', async () => {
    const onFinish = vi.fn();
    const Cancelled = () => {
      const fallbackRef = useRef<HTMLHeadingElement>(null);
      const [notice, setNotice] = useState('');
      const actions = useActionDialog(OLGA.id, fallbackRef, setNotice);
      return (
        <>
          <p role="status">{notice}</p>
          <button
            type="button"
            onClick={() =>
              actions.open({ start: CONFIRM, notFoundMessage: '', send: onFinish }, null)
            }
          >
            Abrir
          </button>
          {actions.dialog === null ? null : (
            <ActionDialog adminId={OLGA.id} {...actions.dialog} onFinish={actions.finish} />
          )}
        </>
      );
    };
    const { user } = renderAdmin(<Cancelled />, []);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
