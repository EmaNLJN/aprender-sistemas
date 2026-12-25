import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDialogs } from '../../../features/sign-in/ui/render-access';
import { ProgressSyncContext, type ProgressSyncState } from '../../../features/progress-sync';
import {
  SignOutProgressContext,
  type SignOutLeftover,
  type SignOutProgress,
} from '../../../features/sign-in';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { apiErrorBodyFactory } from '../../../shared/api/http/api-error.factory';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import { fakeProgressSync } from './progress-sync.fixture';
import SignOutFlow from './SignOutFlow';
import SignOutSection from './SignOutSection';

vi.mock('../../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));

const TITLE = 'Hay cambios que no llegaron a tu cuenta';
const MISMATCH = 'La sesión cambió de cuenta: recargá la página.';
const FILE = { fileName: 'taller-cambios-sin-enviar.json', text: '{}' };

type Flushed = Awaited<ReturnType<SignOutProgress['flushNow']>>;

beforeAll(() => stubDialogs());
beforeEach(() => vi.mocked(downloadJsonFile).mockClear());

function left(overrides: Partial<SignOutLeftover> = {}): Flushed {
  return { kind: 'left', count: 2, reason: 'offline', keepable: true, ...overrides };
}

function renderSignOut(state: Partial<ProgressSyncState> = {}, logoutStatus = 204) {
  const { sync, store } = fakeProgressSync({ status: 'offline', unsentCount: 2, ...state });
  const events: string[] = [];
  let finishFlush: (outcome: Flushed) => void = () => undefined;
  let finishLogout: () => void = () => undefined;
  const flushNow = vi.fn(() => {
    events.push('flush');
    return new Promise<Flushed>((resolve) => {
      finishFlush = resolve;
    });
  });
  const progress: SignOutProgress = {
    flushNow,
    afterSignOut: (choice) => events.push(`after ${choice}`),
    forgetAccount: () => undefined,
  };
  const client = createApiClient({
    fetch: async () => {
      events.push('logout');
      await new Promise<void>((resolve) => {
        finishLogout = resolve;
      });
      if (logoutStatus === 204) return new Response(null, { status: 204 });
      const body = logoutStatus === 409 ? { code: 'account_mismatch', message: MISMATCH } : {};
      return Response.json(apiErrorBodyFactory.build(body), { status: logoutStatus });
    },
    readCookies: () => 'XSRF-TOKEN=abc',
  });
  const reloadDocument = vi.fn<() => void>();
  render(
    <ApiClientContext value={client}>
      <SignOutProgressContext value={progress}>
        <ProgressSyncContext value={sync}>
          <SignOutFlow
            userId={41}
            reloadDocument={reloadDocument}
            onFailed={vi.fn()}
            focusWithoutButton={vi.fn()}
          >
            <SignOutSection />
          </SignOutFlow>
        </ProgressSyncContext>
      </SignOutProgressContext>
    </ApiClientContext>,
  );
  const user = userEvent.setup();
  return {
    user,
    sync,
    store,
    events,
    flushNow,
    reloadDocument,
    leave: () => user.click(screen.getByRole('button', { name: 'Salir' })),
    finishFlush: (outcome: Flushed) => act(async () => finishFlush(outcome)),
    finishLogout: () => act(async () => finishLogout()),
  };
}

const button = (name: string) => screen.getByRole('button', { name });
const question = () => screen.queryByRole('dialog', { name: TITLE });

describe('«Salir» while the changes are on their way', () => {
  it('waits for them before closing the session, however many clicks', async () => {
    const section = renderSignOut();

    await section.leave();
    await section.user.click(button('Enviando tus cambios…'));

    expect(button('Enviando tus cambios…')).toBeDisabled();
    expect(section.flushNow).toHaveBeenCalledOnce();
    expect(section.events).toEqual(['flush']);
  });

  it('closes the session without asking when everything left, and only then cleans', async () => {
    const section = renderSignOut();
    await section.leave();

    await section.finishFlush({ kind: 'sent' });

    expect(button('Saliendo…')).toBeDisabled();
    expect(question()).toBeNull();
    expect(section.events).toEqual(['flush', 'logout']);
    await section.finishLogout();
    expect(section.events).toEqual(['flush', 'logout', 'after keep']);
    expect(section.reloadDocument).toHaveBeenCalledOnce();
  });
});

describe('«Salir» with changes that did not leave', () => {
  it('stays in the session on the way back, with the focus on «Salir»', async () => {
    const section = renderSignOut();
    await section.leave();
    await section.finishFlush(left());

    await section.user.click(button('Volver al taller'));

    expect(question()).toBeNull();
    expect(button('Salir')).toBeEnabled();
    expect(button('Salir')).toHaveFocus();
    expect(section.events).toEqual(['flush']);
  });

  it.each([
    ['Conservarlos y salir', 'keep'],
    ['Descartarlos y salir', 'discard'],
  ])('«%s» closes the session and then applies «%s»', async (name, choice) => {
    const section = renderSignOut();
    await section.leave();
    await section.finishFlush(left());

    await section.user.click(button(name));
    expect(section.events).toEqual(['flush', 'logout']);
    await section.finishLogout();

    expect(section.events).toEqual(['flush', 'logout', `after ${choice}`]);
    expect(section.reloadDocument).toHaveBeenCalledOnce();
  });

  it('cleans too when the session had already ended', async () => {
    const section = renderSignOut({}, 401);
    await section.leave();
    await section.finishFlush(left({ reason: 'signed-out' }));

    await section.user.click(button('Descartarlos y salir'));
    await section.finishLogout();

    expect(section.events).toEqual(['flush', 'logout', 'after discard']);
  });

  it('discards nothing when the session cannot be closed', async () => {
    const section = renderSignOut({}, 500);
    await section.leave();
    await section.finishFlush(left());

    await section.user.click(button('Descartarlos y salir'));
    await section.finishLogout();

    expect(section.events).toEqual(['flush', 'logout']);
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cerrar la sesión');
    expect(button('Reintentar')).toBeEnabled();
    expect(section.reloadDocument).not.toHaveBeenCalled();
  });

  it('downloads the file of the engine and keeps asking', async () => {
    const section = renderSignOut({ mode: 'shared' });
    vi.mocked(section.sync.downloadUnsent).mockReturnValue(FILE);
    await section.leave();
    await section.finishFlush(left({ keepable: false }));

    await section.user.click(button('Descargar una copia'));

    expect(downloadJsonFile).toHaveBeenCalledExactlyOnceWith(FILE);
    expect(question()).not.toBeNull();
    expect(section.events).toEqual(['flush']);
  });

  it('offers no copy when the engine has none to give', async () => {
    const section = renderSignOut({ status: null });
    await section.leave();
    await section.finishFlush(left({ keepable: false }));

    expect(button('Salir sin enviarlos')).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Descargar una copia' })).toBeNull();
  });

  it('stops offering to keep them when the computer turns shared meanwhile', async () => {
    const section = renderSignOut();
    await section.leave();
    await section.finishFlush(left());

    act(() => section.store.setState({ mode: 'shared' }));

    expect(screen.queryByRole('button', { name: 'Conservarlos y salir' })).toBeNull();
    expect(button('Salir sin enviarlos')).toBeEnabled();
  });

  it('closes without asking when the tab is left with another account, and says why it cannot', async () => {
    const section = renderSignOut({ accountMismatch: { lostOnReload: 2 } }, 409);
    await section.leave();

    await section.finishFlush(left({ reason: 'account-changed' }));
    await section.finishLogout();

    expect(question()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(MISMATCH);
    expect(button('Recargar')).toBeEnabled();
    expect(section.events).toEqual(['flush', 'logout']);
  });

  it('withdraws the question and does the same when the account changes while it is open', async () => {
    const section = renderSignOut({}, 409);
    await section.leave();
    await section.finishFlush(left());

    await act(async () => section.store.setState({ accountMismatch: { lostOnReload: 2 } }));
    await section.finishLogout();

    expect(question()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(MISMATCH);
    expect(button('Recargar')).toBeEnabled();
    expect(section.events).toEqual(['flush', 'logout']);
  });
});

describe('the question of «Salir» while the engine goes on', () => {
  it('says what is left and why, as it changes', async () => {
    const section = renderSignOut();
    await section.leave();
    await section.finishFlush(left());

    act(() => section.store.setState({ status: 'error', unsentCount: 3 }));

    expect(
      screen.getByText('3 cambios no se pudieron enviar: el taller no responde.'),
    ).toBeInTheDocument();
  });

  it('keeps what it said while the engine is trying again', async () => {
    const section = renderSignOut();
    await section.leave();
    await section.finishFlush(left());

    act(() => section.store.setState({ status: 'pending' }));

    expect(
      screen.getByText('2 cambios no se pudieron enviar: no hay conexión con el taller.'),
    ).toBeInTheDocument();
  });

  it.each([
    ['in the browser', 'browser'],
    ['in memory', 'shared'],
  ] as const)('leaves by itself when everything arrives, %s', async (_name, mode) => {
    const section = renderSignOut({ mode });
    await section.leave();
    await section.finishFlush(left({ keepable: mode === 'browser' }));

    await act(async () => section.store.setState({ status: 'synced', unsentCount: 0 }));
    expect(question()).toBeNull();
    await section.finishLogout();

    expect(section.events).toEqual(['flush', 'logout', 'after keep']);
    expect(section.reloadDocument).toHaveBeenCalledOnce();
  });

  const LOSSES = [
    [
      'the server refused them',
      { rejectedCount: 2 },
      '2 cambios no se pudieron enviar: el taller no los aceptó.',
    ],
    [
      'the progress was erased elsewhere',
      { epochChange: { resetAt: null, ownReset: false, copy: null } },
      '2 cambios no se pudieron enviar: tu progreso se borró desde otra pestaña o dispositivo.',
    ],
  ] as const;

  it.each(LOSSES)(
    'stays open and says so when the queue empties because %s',
    async (_name, lost, text) => {
      const section = renderSignOut();
      await section.leave();
      await section.finishFlush(left());

      await act(async () => section.store.setState({ ...lost, status: 'synced', unsentCount: 0 }));

      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Conservarlos y salir' })).toBeNull();
      expect(button('Salir sin enviarlos')).toBeEnabled();
      expect(section.events).toEqual(['flush']);
    },
  );

  it.each([
    ['offers', FILE, 1],
    ['does not offer', null, 0],
  ])('%s a copy after a loss by what the engine holds then', async (_name, file, offered) => {
    const section = renderSignOut();
    await section.leave();
    await section.finishFlush(left());
    vi.mocked(section.sync.downloadUnsent).mockReturnValue(file);

    await act(async () =>
      section.store.setState({ rejectedCount: 1, status: 'synced', unsentCount: 0 }),
    );

    expect(
      screen.getByText('1 cambio no se pudo enviar: el taller no lo aceptó.'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Descargar una copia' })).toHaveLength(offered);
  });

  it.each([
    ['rejected', '2 cambios no se pudieron enviar: el taller no los aceptó.'],
    [
      'erased',
      '2 cambios no se pudieron enviar: tu progreso se borró desde otra pestaña o dispositivo.',
    ],
  ])(
    'never leaves by itself from a question about what was %s before asking',
    async (reason, text) => {
      const section = renderSignOut({ status: 'synced', unsentCount: 0 });
      await section.leave();
      await section.finishFlush(left({ reason, keepable: false }));

      await act(async () => section.store.setState({ clockSkewMs: 1 }));
      await act(async () => section.store.setState({ accountMismatch: { lostOnReload: 0 } }));

      expect(screen.getByText(text)).toBeInTheDocument();
      expect(section.events).toEqual(['flush']);
    },
  );

  it('leaves by itself over what was refused before asking', async () => {
    const section = renderSignOut({ rejectedCount: 1 });
    await section.leave();
    await section.finishFlush(left());

    await act(async () => section.store.setState({ status: 'synced', unsentCount: 0 }));

    expect(section.events).toEqual(['flush', 'logout']);
  });

  it('stays as asked when the engine never ran', async () => {
    const section = renderSignOut({ status: null, unsentCount: 0 });
    await section.leave();
    await section.finishFlush(left({ reason: 'error' }));

    act(() => section.store.setState({ clockSkewMs: 1 }));

    expect(
      screen.getByText('2 cambios no se pudieron enviar: el taller no responde.'),
    ).toBeInTheDocument();
    expect(section.events).toEqual(['flush']);
  });
});

describe('«Salir» while the student goes on writing', () => {
  const REASON = '2 cambios no se pudieron enviar: seguiste escribiendo mientras salías.';

  it('keeps what is left without asking, where it can be kept', async () => {
    const section = renderSignOut({ status: 'pending' });
    await section.leave();

    await section.finishFlush(left({ reason: 'still-writing' }));
    await section.finishLogout();

    expect(question()).toBeNull();
    expect(section.events).toEqual(['flush', 'logout', 'after keep']);
  });

  it('asks in memory, and leaves by itself once everything arrives', async () => {
    const section = renderSignOut({ mode: 'shared', status: 'pending' });
    await section.leave();
    await section.finishFlush(left({ keepable: false, reason: 'still-writing' }));
    expect(screen.getByText(REASON)).toBeInTheDocument();

    await act(async () => section.store.setState({ status: 'synced', unsentCount: 0 }));

    expect(question()).toBeNull();
    expect(section.events).toEqual(['flush', 'logout']);
  });
});

describe('«Salir» in memory with another account in the session', () => {
  const REASON = '2 cambios no se pudieron enviar: la sesión cambió de cuenta.';

  it('asks, because nothing can be kept for later', async () => {
    const section = renderSignOut({ mode: 'shared', accountMismatch: { lostOnReload: 2 } });
    await section.leave();

    await section.finishFlush(left({ keepable: false, reason: 'account-changed' }));

    expect(screen.getByText(REASON)).toBeInTheDocument();
    expect(button('Salir sin enviarlos')).toBeEnabled();
    expect(section.events).toEqual(['flush']);
  });

  it('keeps the open question and changes its reason when the account changes', async () => {
    const section = renderSignOut({ mode: 'shared', status: 'offline', unsentCount: 2 });
    await section.leave();
    await section.finishFlush(left({ keepable: false }));

    await act(async () => section.store.setState({ accountMismatch: { lostOnReload: 2 } }));

    expect(screen.getByText(REASON)).toBeInTheDocument();
    expect(section.events).toEqual(['flush']);
  });
});

describe('«Tu progreso» in «Tu cuenta»', () => {
  it.each([
    ['synced', 'Sincronizado con tu cuenta'],
    ['pending', 'Enviando a tu cuenta…'],
    ['offline', 'Sin conexión con el taller'],
    ['error', 'No pudimos sincronizar'],
    ['signed-out', 'Sesión vencida'],
    ['outdated', 'Pestaña vieja'],
  ] as const)('says where a %s account stands', (status, text) => {
    renderSignOut({ status });

    expect(screen.getByRole('term')).toHaveTextContent('Tu progreso');
    expect(screen.getByRole('definition')).toHaveTextContent(text);
  });

  it('follows the engine while the dialog is open', () => {
    const section = renderSignOut({ status: 'pending' });

    act(() => section.store.setState({ status: 'synced' }));

    expect(screen.getByRole('definition')).toHaveTextContent('Sincronizado con tu cuenta');
  });

  it.each(['pending', 'synced', null] as const)(
    'says the session changed account, over a %s status',
    (status) => {
      renderSignOut({ status, accountMismatch: { lostOnReload: 0 } });

      expect(screen.getByRole('definition')).toHaveTextContent('La sesión cambió de cuenta');
    },
  );

  it('is not there before the engine says anything', () => {
    renderSignOut({ status: null });

    expect(screen.queryByText('Tu progreso')).toBeNull();
  });
});
