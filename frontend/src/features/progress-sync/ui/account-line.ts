import type { SyncStatus } from '../model/types';

const LINES: Readonly<Record<SyncStatus, string>> = {
  synced: 'Sincronizado con tu cuenta',
  pending: 'Enviando a tu cuenta…',
  offline: 'Sin conexión con el taller',
  error: 'No pudimos sincronizar',
  'signed-out': 'Sesión vencida',
  outdated: 'Pestaña vieja',
};

export function accountLine(status: SyncStatus | null): string | null {
  return status === null ? null : LINES[status];
}
