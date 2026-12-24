import type { StoreApi } from 'zustand/vanilla';
import type { ProgressSyncState, StorageMode, SyncStatus } from '../model/types';

const PROBLEM_TOASTS = {
  offline: {
    browser:
      'Sin conexión con el taller. Tus cambios quedan en este navegador y se envían cuando vuelva.',
    memory:
      'Sin conexión con el taller. Tus cambios viven sólo en esta pestaña: no la cierres hasta que se envíen.',
  },
  error: {
    browser: 'No pudimos sincronizar con el taller. Lo reintentamos solos.',
    memory:
      'No pudimos sincronizar con el taller. Lo reintentamos solos; no cierres la pestaña todavía.',
  },
};
const BACK_TOAST = 'Listo: tus cambios llegaron a tu cuenta.';

const HEALTHY: readonly (SyncStatus | null)[] = ['synced', 'pending'];
const KEEPS_CHANGES_WAITING: readonly (SyncStatus | null)[] = ['offline', 'error', 'signed-out'];

// From the first change left waiting until the account is up to date again.
interface Episode {
  readonly acceptedBefore: number;
  readonly lostSomething: boolean;
}

function lostSince(before: ProgressSyncState, now: ProgressSyncState): boolean {
  const refused = now.rejectedCount > before.rejectedCount;
  const erased =
    now.epochChange !== null && now.epochChange.resetAt !== before.epochChange?.resetAt;
  return refused || erased;
}

function follow(
  episode: Episode | null,
  before: ProgressSyncState,
  now: ProgressSyncState,
): Episode | null {
  if (episode !== null) {
    return { ...episode, lostSomething: episode.lostSomething || lostSince(before, now) };
  }
  const somethingWaits = KEEPS_CHANGES_WAITING.includes(now.status) && now.unsentCount > 0;
  return somethingWaits ? { acceptedBefore: now.acceptedCount, lostSomething: false } : null;
}

function everythingArrived(episode: Episode, { acceptedCount }: ProgressSyncState): boolean {
  return acceptedCount > episode.acceptedBefore && !episode.lostSomething;
}

function problemToast(status: 'offline' | 'error', mode: StorageMode): string {
  return PROBLEM_TOASTS[status][mode === 'browser' ? 'browser' : 'memory'];
}

function toastFor(
  episode: Episode | null,
  before: ProgressSyncState,
  now: ProgressSyncState,
): string | null {
  const { status, mode } = now;
  if (status === before.status) return null;
  if (status === 'synced') {
    return episode !== null && everythingArrived(episode, now) ? BACK_TOAST : null;
  }
  if ((status === 'offline' || status === 'error') && HEALTHY.includes(before.status))
    return problemToast(status, mode);
  return null;
}

export function watchSyncToasts(
  store: StoreApi<ProgressSyncState>,
  notify: (message: string) => void,
): () => void {
  let episode = follow(null, store.getState(), store.getState());
  return store.subscribe((now, before) => {
    const followed = follow(episode, before, now);
    const toast = toastFor(followed, before, now);
    episode = now.status === 'synced' ? null : followed;
    if (toast !== null) notify(toast);
  });
}
