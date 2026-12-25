import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDialogs } from '../../../features/sign-in/ui/render-access';
import { sessionStore } from '../../../entities/session';
import { ProgressSyncContext, type ProgressSyncState } from '../../../features/progress-sync';
import {
  OtherAccountExitContext,
  SignOutProgressContext,
  type SignOutProgress,
} from '../../../features/sign-in';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { apiErrorBodyFactory } from '../../../shared/api/http/api-error.factory';
import AccountMenu from './AccountMenu';
import { fakeProgressSync } from './progress-sync.fixture';
import { ANA } from './render-account';

const TITLE = 'Hay cambios que no llegaron a tu cuenta';

type Flushed = Awaited<ReturnType<SignOutProgress['flushNow']>>;

const LEFT: Flushed = { kind: 'left', count: 2, reason: 'offline', keepable: true };

let entryHost: HTMLElement;

beforeAll(() => stubDialogs());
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
afterEach(() => entryHost.remove());

function renderMenu(
  logoutStatus = 204,
  headers?: Record<string, string>,
  state: Partial<ProgressSyncState> = {},
) {
  const events: string[] = [];
  let finishFlush: (outcome: Flushed) => void = () => undefined;
  const progress: SignOutProgress = {
    flushNow: () =>
      new Promise<Flushed>((resolve) => {
        finishFlush = resolve;
      }),
    afterSignOut: (choice) => events.push(`after ${choice}`),
    forgetAccount: () => undefined,
  };
  const client = createApiClient({
    fetch: async () => {
      events.push('logout');
      if (logoutStatus === 204) return new Response(null, { status: 204 });
      const code = logoutStatus === 409 ? 'account_mismatch' : undefined;
      const body = code === undefined ? {} : { code, message: 'No se puede.' };
      return Response.json(apiErrorBodyFactory.build(body), { status: logoutStatus, headers });
    },
    readCookies: () => 'XSRF-TOKEN=abc',
  });
  const reloadDocument = vi.fn<() => void>();
  const leaveForOtherAccount = vi.fn<() => void>();
  const { sync, store } = fakeProgressSync(state);
  render(
    <ApiClientContext value={client}>
      <SignOutProgressContext value={progress}>
        <ProgressSyncContext value={sync}>
          <OtherAccountExitContext value={leaveForOtherAccount}>
            <AccountMenu entryHost={entryHost} reloadDocument={reloadDocument} />
          </OtherAccountExitContext>
        </ProgressSyncContext>
      </SignOutProgressContext>
    </ApiClientContext>,
  );
  const user = userEvent.setup();
  const entry = () => within(entryHost).getByRole('button', { name: 'Tu cuenta' });
  const click = (name: string) => user.click(screen.getByRole('button', { name }));
  return {
    events,
    store,
    reloadDocument,
    leaveForOtherAccount,
    entry,
    click,
    open: () => user.click(entry()),
    finishFlush: (outcome: Flushed) => act(async () => finishFlush(outcome)),
  };
}

const account = () => screen.queryByRole('dialog', { name: 'Tu cuenta' });
const question = () => screen.queryByRole('dialog', { name: TITLE });

async function leaveAndClose(menu: ReturnType<typeof renderMenu>): Promise<void> {
  await menu.open();
  await menu.click('Salir');
  await menu.click('Volver al taller');
  expect(account()).toBeNull();
}

describe('«Salir» when «Tu cuenta» is closed while the changes are on their way', () => {
  it('asks over the workshop and gives the focus back to «Tu cuenta»', async () => {
    const menu = renderMenu();
    await leaveAndClose(menu);

    await menu.finishFlush(LEFT);
    expect(question()).not.toBeNull();
    expect(account()).toBeNull();
    await menu.click('Volver al taller');

    expect(question()).toBeNull();
    expect(menu.entry()).toHaveFocus();
    expect(menu.events).toEqual([]);
  });

  it('still leaves with the choice made there', async () => {
    const menu = renderMenu();
    await leaveAndClose(menu);
    await menu.finishFlush(LEFT);

    await menu.click('Descartarlos y salir');

    expect(menu.events).toEqual(['logout', 'after discard']);
    expect(menu.reloadDocument).toHaveBeenCalledOnce();
  });

  it('is still sending when «Tu cuenta» opens again, and asks over it', async () => {
    const menu = renderMenu();
    await leaveAndClose(menu);

    await menu.open();
    expect(screen.getByRole('button', { name: 'Enviando tus cambios…' })).toBeDisabled();
    await menu.finishFlush(LEFT);
    await menu.click('Descartarlos y salir');

    expect(menu.events).toEqual(['logout', 'after discard']);
  });

  it('opens «Tu cuenta» again with the error when the session cannot be closed', async () => {
    const menu = renderMenu(500);
    await leaveAndClose(menu);

    await menu.finishFlush({ kind: 'sent' });

    expect(account()).not.toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cerrar la sesión');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
  });
});

describe('a «Salir» that failed, once «Tu cuenta» is closed', () => {
  async function failAndReopen(status: number, headers?: Record<string, string>) {
    const menu = renderMenu(status, headers);
    await menu.open();
    await menu.click('Salir');
    await menu.finishFlush({ kind: 'sent' });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await menu.click('Volver al taller');
    await menu.open();
    return menu;
  }

  it('is forgotten when it opens again', async () => {
    await failAndReopen(500);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeEnabled();
  });

  it('is forgotten with the wait of its rate limit', async () => {
    await failAndReopen(429, { 'Retry-After': '60' });

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeEnabled();
  });
});

const heading = () => screen.getByRole('heading', { name: TITLE });

describe('the question of «Salir» when it interrupts', () => {
  async function interrupted() {
    const editor = document.createElement('textarea');
    document.body.append(editor);
    const menu = renderMenu();
    await leaveAndClose(menu);
    editor.focus();
    await menu.finishFlush(LEFT);
    return { menu, editor };
  }

  afterEach(() => document.querySelectorAll('textarea').forEach((editor) => editor.remove()));

  it('takes the focus on its title, so no key meant for the page answers it', async () => {
    await interrupted();

    expect(heading()).toHaveFocus();
  });

  it('gives the focus back where it was', async () => {
    const { menu, editor } = await interrupted();

    await menu.click('Volver al taller');

    expect(editor).toHaveFocus();
  });

  it('gives it to «Tu cuenta» when that place is gone', async () => {
    const { menu, editor } = await interrupted();
    editor.remove();

    await menu.click('Volver al taller');

    expect(menu.entry()).toHaveFocus();
  });

  it('does the same over a dialog of «Tu cuenta»', async () => {
    const menu = renderMenu();
    await menu.open();
    await menu.click('Salir');
    await menu.click('Cambiar la contraseña');
    const field = screen.getByLabelText('Contraseña actual');
    field.focus();

    await menu.finishFlush(LEFT);
    expect(heading()).toHaveFocus();
    await act(async () => heading().closest('dialog')!.close());

    expect(field).toHaveFocus();
  });
});

describe('a «Salir» that ends with another account', () => {
  async function failWithMismatch(state: Partial<ProgressSyncState> = {}) {
    const menu = renderMenu(409, undefined, state);
    await leaveAndClose(menu);
    return menu;
  }

  it('does not open «Tu cuenta» over the dialog of the other account', async () => {
    const menu = await failWithMismatch();
    act(() => menu.store.setState({ accountMismatch: { lostOnReload: 0 } }));

    await menu.finishFlush({ kind: 'sent' });

    expect(account()).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reloads by the exit of the document when the close itself finds out', async () => {
    const menu = await failWithMismatch();
    await menu.finishFlush({ kind: 'sent' });

    await menu.click('Recargar');

    expect(menu.leaveForOtherAccount).toHaveBeenCalledOnce();
    expect(menu.reloadDocument).not.toHaveBeenCalled();
  });
});

describe('the question of «Salir» over «Tu cuenta»', () => {
  it('starts on the way back, after the click on «Salir»', async () => {
    const menu = renderMenu();
    await menu.open();
    await menu.click('Salir');

    await menu.finishFlush(LEFT);

    const asked = screen.getByRole('dialog', { name: TITLE });
    expect(within(asked).getByRole('button', { name: 'Volver al taller' })).toHaveFocus();
  });

  it('closes without closing «Tu cuenta», and the focus goes back to «Salir»', async () => {
    const menu = renderMenu();
    await menu.open();
    await menu.click('Salir');
    await menu.finishFlush(LEFT);

    await act(async () => (question() as HTMLDialogElement).close());

    expect(question()).toBeNull();
    expect(account()).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Salir' })).toHaveFocus();
  });
});
