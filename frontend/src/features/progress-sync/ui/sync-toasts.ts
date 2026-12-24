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

interface Seen {
  readonly status: SyncStatus | null;
  readonly owesReturn: boolean;
}

function see(seen: Seen, { status, unsentCount }: ProgressSyncState): Seen {
  const somethingWaits = KEEPS_CHANGES_WAITING.includes(status) && unsentCount > 0;
  return { status, owesReturn: status !== 'synced' && (seen.owesReturn || somethingWaits) };
}

function problemToast(status: 'offline' | 'error', mode: StorageMode): string {
  return PROBLEM_TOASTS[status][mode === 'browser' ? 'browser' : 'memory'];
}

function toastFor(before: Seen, { status, mode }: ProgressSyncState): string | null {
  if (status === before.status) return null;
  if (status === 'synced') return before.owesReturn ? BACK_TOAST : null;
  if ((status === 'offline' || status === 'error') && HEALTHY.includes(before.status))
    return problemToast(status, mode);
  return null;
}

export function watchSyncToasts(
  store: StoreApi<ProgressSyncState>,
  notify: (message: string) => void,
): () => void {
  let seen = see({ status: null, owesReturn: false }, store.getState());
  return store.subscribe((state) => {
    const toast = toastFor(seen, state);
    seen = see(seen, state);
    if (toast !== null) notify(toast);
  });
}
