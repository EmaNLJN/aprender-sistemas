import type { SyncStatus } from '../model/types';

export type AccountFamily = 'synced' | 'pending' | 'problem';

export interface AccountLine {
  readonly text: string;
  readonly family: AccountFamily;
}

const LINES: Readonly<Record<SyncStatus, AccountLine>> = {
  synced: { text: 'Sincronizado con tu cuenta', family: 'synced' },
  pending: { text: 'Enviando a tu cuenta…', family: 'pending' },
  offline: { text: 'Sin conexión con el taller', family: 'problem' },
  error: { text: 'No pudimos sincronizar', family: 'problem' },
  'signed-out': { text: 'Sesión vencida', family: 'problem' },
  outdated: { text: 'Pestaña vieja', family: 'problem' },
};

export function accountLine(status: SyncStatus | null): AccountLine | null {
  return status === null ? null : LINES[status];
}
