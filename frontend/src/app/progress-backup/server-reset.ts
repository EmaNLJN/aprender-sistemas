import type { ResetRefusal, ServerReset } from '../../features/progress-backup';
import type { ReauthenticationOutcome } from '../../features/sign-in';
import type { ApiClient, ApiFailure } from '../../shared/api/http';

export const SERVER_UNREACHABLE =
  'No pudimos borrar tu progreso: el taller no responde. No se borró nada; probá de nuevo más tarde.';
export const EPOCH_MOVED =
  'Tu progreso de la cuenta se acaba de borrar desde otra pestaña o dispositivo. No se borró nada de este navegador: si querés, volvé a confirmar.';
export const ACCOUNT_LOST = 'La sesión cambió de cuenta: recargá la página.';

export interface ServerResetDependencies {
  readonly client: ApiClient;
  accountId(): number | null;
  reauthenticate(expectedUserId: number): Promise<ReauthenticationOutcome>;
}

export const refusalFor: (failure: ApiFailure) => ResetRefusal = () => {
  throw new Error('not implemented');
};

export const createServerReset: (dependencies: ServerResetDependencies) => ServerReset = () => {
  throw new Error('not implemented');
};
