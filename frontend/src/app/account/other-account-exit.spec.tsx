import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProgressSyncState } from '../../features/progress-sync';
import { syncStateFactory } from '../../features/progress-sync/ui/sync-state.factory';
import { stubDialogs } from '../../features/sign-in/ui/render-access';
import { downloadJsonFile } from '../../shared/lib/download-file';

const engine = vi.hoisted(() => ({
  state: null as unknown as ProgressSyncState,
  downloadUnsent: vi.fn(),
  reload: vi.fn(),
}));

vi.mock('../../shared/lib/download-file', () => ({ downloadJsonFile: vi.fn() }));
vi.mock('../progress-sync/app-progress-sync', () => ({
  appProgressSync: () => ({
    state: { getState: () => engine.state },
    downloadUnsent: engine.downloadUnsent,
  }),
  reloadLeavingAccount: engine.reload,
}));

const FILE = { fileName: 'taller-cambios-sin-enviar.json', text: '{}' };

beforeAll(() => stubDialogs());
beforeEach(() => {
  vi.resetModules();
  vi.mocked(downloadJsonFile).mockClear();
  engine.reload.mockClear();
  engine.downloadUnsent.mockReset().mockReturnValue(FILE);
});

// The exit of a document is one and it keeps what it found: each test loads its own.
async function newDocument(state: Partial<ProgressSyncState>) {
  engine.state = syncStateFactory.build(state);
  const { leaveForOtherAccount } = await import('./other-account-exit');
  const { default: AccountChangedNotice } = await import('./AccountChangedNotice');
  render(<AccountChangedNotice />);
  return () => act(async () => leaveForOtherAccount());
}

const changed = () => screen.queryByRole('alertdialog', { name: 'Cambiaste de cuenta' });
const click = (name: string) => userEvent.setup().click(screen.getByRole('button', { name }));

describe('leaving because another account signed in', () => {
  it.each<[string, Partial<ProgressSyncState>]>([
    ['the browser keeps what was not sent', { mode: 'browser', unsentCount: 2 }],
    ['nothing was waiting', { mode: 'shared', lostOnUnload: 0 }],
  ])('reloads at once when %s', async (_case, state) => {
    const leave = await newDocument(state);

    await leave();

    expect(engine.reload).toHaveBeenCalledOnce();
    expect(changed()).toBeNull();
  });

  it('offers the copy of the previous account before reloading, from memory', async () => {
    const leave = await newDocument({ mode: 'blocked', lostOnUnload: 2 });

    await leave();

    expect(changed()).toHaveAccessibleDescription(/tiene 2 cambios/);
    expect(engine.reload).not.toHaveBeenCalled();
    await click('Descargar lo que no se envió');
    expect(downloadJsonFile).toHaveBeenCalledExactlyOnceWith(FILE);
    await click('Seguir');
    expect(engine.reload).toHaveBeenCalledOnce();
  });

  it('keeps what it found when a second wait ends with the same sign-in', async () => {
    const leave = await newDocument({ mode: 'shared', lostOnUnload: 2 });
    await leave();
    engine.state = syncStateFactory.build({ mode: 'shared', lostOnUnload: 0 });
    engine.downloadUnsent.mockReturnValue(null);

    await leave();

    expect(engine.reload).not.toHaveBeenCalled();
    expect(changed()).toHaveAccessibleDescription(/tiene 2 cambios/);
    await click('Descargar lo que no se envió');
    expect(downloadJsonFile).toHaveBeenCalledExactlyOnceWith(FILE);
  });

  it('leaves the question to the dialog of the other account when that one got there first', async () => {
    const accountMismatch = { lostOnReload: 2 };
    const leave = await newDocument({ mode: 'shared', lostOnUnload: 2, accountMismatch });

    await leave();

    expect(changed()).toBeNull();
    expect(engine.reload).not.toHaveBeenCalled();
  });
});
