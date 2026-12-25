import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionStore, type PublishedUser } from '../../entities/session';
import type { ProgressSyncState } from '../../features/progress-sync';
import { COPY_FILE, fakeSync } from '../../features/progress-sync/ui/sync-surfaces.fixture';
import type { RequestSignIn } from '../../features/sign-in';
import { resetSession, stubDialogs } from '../../features/sign-in/ui/render-access';
import { downloadJsonFile } from '../../shared/lib/download-file';
import SyncNotices from './SyncNotices';

vi.mock('../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));

const ANA = { id: 41 } as PublishedUser;
const BETO = { id: 52 } as PublishedUser;

beforeAll(() => stubDialogs());
beforeEach(() => {
  vi.mocked(downloadJsonFile).mockClear();
  localStorage.clear();
  document.body.replaceChildren();
  resetSession(ANA);
});

function renderNotices(initial: Partial<ProgressSyncState> = {}) {
  const sync = fakeSync({ status: 'signed-out', unsentCount: 2, ...initial });
  const noticeHost = document.body.appendChild(document.createElement('div'));
  let answer: (user: PublishedUser) => void = () => undefined;
  const requestSignIn = vi.fn<RequestSignIn>(() => new Promise((resolve) => (answer = resolve)));
  const reload = vi.fn();
  const leave = vi.fn();
  render(
    <SyncNotices
      sync={sync.asSync}
      noticeHost={noticeHost}
      requestSignIn={requestSignIn}
      reloadDocument={reload}
      reloadLeavingAccount={leave}
    />,
  );
  const user = userEvent.setup();
  const signInAs = async (account: PublishedUser) => {
    await act(async () => {
      sessionStore.getState().applyUser(account);
      answer(account);
    });
  };
  return { sync, noticeHost, requestSignIn, reload, leave, user, signInAs };
}

const button = (name: string) => screen.getByRole('button', { name });
const changed = () => screen.queryByRole('alertdialog', { name: 'Cambiaste de cuenta' });

describe('the notices of the synchronization', () => {
  it('draws the strip in its container and asks for nothing by itself', () => {
    const { noticeHost, requestSignIn } = renderNotices();
    expect(noticeHost.querySelectorAll('.sync-notice')).toHaveLength(1);
    expect(requestSignIn).not.toHaveBeenCalled();
  });

  it('reloads for a stale tab without leaving the account', async () => {
    const { reload, leave, user } = renderNotices({ status: 'outdated' });
    await user.click(button('Recargar'));
    expect(reload).toHaveBeenCalledOnce();
    expect(leave).not.toHaveBeenCalled();
  });

  it('asks to sign in once, and stays for the same account', async () => {
    const { requestSignIn, leave, user, signInAs } = renderNotices();
    await user.click(button('Ingresar'));
    await user.click(button('Ingresar'));
    expect(requestSignIn).toHaveBeenCalledOnce();
    await signInAs(ANA);
    expect(leave).not.toHaveBeenCalled();
    expect(changed()).toBeNull();
    await user.click(button('Ingresar'));
    expect(requestSignIn).toHaveBeenCalledTimes(2);
  });

  it.each<[string, Partial<ProgressSyncState>]>([
    ['the browser keeps what was not sent', { mode: 'browser' }],
    ['nothing was waiting', { mode: 'shared', unsentCount: 0 }],
  ])('leaves for another account without a question when %s', async (_case, state) => {
    const { leave, user, signInAs } = renderNotices(state);
    await user.click(button('Ingresar'));
    await signInAs(BETO);
    expect(leave).toHaveBeenCalledOnce();
    expect(changed()).toBeNull();
  });

  it('offers the copy of the previous account before leaving it, from memory', async () => {
    const { sync, noticeHost, leave, user, signInAs } = renderNotices({
      mode: 'blocked',
      lostOnUnload: 2,
    });
    await user.click(button('Ingresar'));
    await signInAs(BETO);
    expect(changed()).toBeVisible();
    expect(noticeHost).not.toContainElement(changed());
    expect(sync.downloadUnsent).toHaveBeenCalledOnce();
    await user.click(button('Descargar lo que no se envió'));
    expect(downloadJsonFile).toHaveBeenCalledWith(COPY_FILE);
    expect(leave).not.toHaveBeenCalled();
    await user.click(button('Seguir'));
    expect(leave).toHaveBeenCalledOnce();
  });

  it('knows the account by what the browser remembers when the session says nothing', async () => {
    resetSession(null);
    localStorage.setItem('taller-v2-cuenta', '41');
    const { leave, user, signInAs } = renderNotices();
    await user.click(button('Ingresar'));
    await signInAs(ANA);
    expect(leave).not.toHaveBeenCalled();
  });

  it('leaves the question to the dialog of the other account when that one got there first', async () => {
    const { sync, leave, user, signInAs } = renderNotices({ mode: 'shared', lostOnUnload: 2 });
    await user.click(button('Ingresar'));
    act(() => {
      sync.state.setState({ accountMismatch: { lostOnReload: 2 } });
    });
    await signInAs(BETO);
    expect(changed()).toBeNull();
    expect(leave).not.toHaveBeenCalled();
  });
});

describe('the focus when a notice leaves', () => {
  async function renderTwoNotices(initial: Partial<ProgressSyncState> = {}) {
    const main = document.body.appendChild(document.createElement('main'));
    main.id = 'main';
    main.tabIndex = -1;
    const view = renderNotices({ status: 'synced', unsentCount: 0, ...initial });
    const report = async (state: Partial<ProgressSyncState>) => {
      await act(async () => {
        view.sync.state.setState(state);
      });
    };
    return { ...view, main, report };
  }

  it('goes to the first button of the notice that stays', async () => {
    const { user } = await renderTwoNotices({ status: 'signed-out', rejectedCount: 1 });
    await user.click(button('Entendido'));
    expect(button('Ingresar')).toHaveFocus();
  });

  it('goes to the content when no notice stays', async () => {
    const { main, user } = await renderTwoNotices({ rejectedCount: 1 });
    await user.click(button('Entendido'));
    expect(main).toHaveFocus();
  });

  it('follows a notice that leaves by itself while it is being used', async () => {
    const { main, report } = await renderTwoNotices({ status: 'signed-out' });
    button('Ingresar').focus();
    await report({ status: 'synced' });
    expect(main).toHaveFocus();
  });

  it('stays where the student took it', async () => {
    const { report } = await renderTwoNotices({ status: 'signed-out', rejectedCount: 1 });
    const elsewhere = document.body.appendChild(document.createElement('button'));
    elsewhere.focus();
    await report({ status: 'synced' });
    expect(elsewhere).toHaveFocus();
  });

  it('is not taken from the page after the student left the notice', async () => {
    const { report } = await renderTwoNotices({ status: 'signed-out' });
    button('Ingresar').focus();
    await act(async () => button('Ingresar').blur());
    await report({ status: 'synced' });
    expect(document.body).toHaveFocus();
  });
});
