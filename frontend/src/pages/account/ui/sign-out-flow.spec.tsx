import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore } from '../../../entities/session';
import { ProgressSyncContext } from '../../../features/progress-sync';
import { SignOutProgressContext, type SignOutProgress } from '../../../features/sign-in';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { apiErrorBodyFactory } from '../../../shared/api/http/api-error.factory';
import AccountMenu from './AccountMenu';
import { installDialogMethods } from './dialog-methods.fixture';
import { fakeProgressSync } from './progress-sync.fixture';
import { ANA } from './render-account';

const TITLE = 'Hay cambios que no llegaron a tu cuenta';

type Flushed = Awaited<ReturnType<SignOutProgress['flushNow']>>;

const LEFT: Flushed = { kind: 'left', count: 2, reason: 'offline', keepable: true };

let restoreDialogs: () => void;
let entryHost: HTMLElement;

beforeAll(() => {
  restoreDialogs = installDialogMethods();
});
afterAll(() => restoreDialogs());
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

function renderMenu(logoutStatus = 204, headers?: Record<string, string>) {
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
      return Response.json(apiErrorBodyFactory.build(), { status: logoutStatus, headers });
    },
    readCookies: () => 'XSRF-TOKEN=abc',
  });
  const reloadDocument = vi.fn<() => void>();
  render(
    <ApiClientContext value={client}>
      <SignOutProgressContext value={progress}>
        <ProgressSyncContext value={fakeProgressSync().sync}>
          <AccountMenu entryHost={entryHost} reloadDocument={reloadDocument} />
        </ProgressSyncContext>
      </SignOutProgressContext>
    </ApiClientContext>,
  );
  const user = userEvent.setup();
  const entry = () => within(entryHost).getByRole('button', { name: 'Tu cuenta' });
  const click = (name: string) => user.click(screen.getByRole('button', { name }));
  return {
    events,
    reloadDocument,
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

describe('the question of «Salir» over «Tu cuenta»', () => {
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
