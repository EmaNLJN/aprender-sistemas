import type {
  ResetConfirmation,
  ResetRefusal,
  ServerReset,
  ServerResetResult,
} from '../../features/progress-backup';
import { WRONG_PASSWORD, confirmPassword, isWrongPassword } from '../../features/confirm-password';
import type { ReauthenticationOutcome } from '../../features/sign-in';
import { mayHaveHappened, type ApiClient, type ApiFailure } from '../../shared/api/http';
import { isPlainObject } from '../../shared/lib/is-plain-object';
import { describeFailure } from '../../shared/ui/form';

export const SERVER_UNREACHABLE =
  'No pudimos borrar tu progreso: el taller no responde. No se borró nada; probá de nuevo más tarde.';
export const EPOCH_MOVED =
  'Tu progreso de la cuenta se acaba de borrar desde otra pestaña o dispositivo. No se borró nada de este navegador: si querés, volvé a confirmar.';
export const RESET_UNKNOWN =
  'No sabemos si se llegó a borrar tu progreso de la cuenta: el taller no respondió. En este navegador no se borró nada; probá de nuevo para terminar.';
export const ACCOUNT_LOST = 'La sesión cambió de cuenta: recargá la página.';

const RESET_FORMAT = 2;
const RESET_DONE = 200;
const UNAUTHENTICATED = 401;
const SERVER_ERROR = 500;
const RELOAD_CODES: ReadonlySet<string> = new Set(['client_outdated', 'account_disabled']);
const NOTHING: ResetRefusal = {
  passwordMessages: [],
  generalMessages: [],
  retryAfterSeconds: null,
  offerReload: false,
  clearPassword: false,
};

type ResponseFailure = Extract<ApiFailure, { kind: 'response' }>;

export interface ServerResetDependencies {
  readonly client: ApiClient;
  accountId(): number | null;
  reauthenticate(expectedUserId: number): Promise<ReauthenticationOutcome>;
}

function general(message: string, offerReload = false): ResetRefusal {
  return { ...NOTHING, generalMessages: [message], offerReload };
}

function refusalForResponse(failure: ResponseFailure): ResetRefusal {
  if (failure.status >= SERVER_ERROR) return general(SERVER_UNREACHABLE);
  if (failure.code === 'epoch_mismatch') return general(EPOCH_MOVED);
  if (isWrongPassword(failure)) return { ...NOTHING, passwordMessages: [WRONG_PASSWORD] };
  if (failure.code === 'password_confirmation_required') {
    return { ...NOTHING, passwordMessages: [failure.message] };
  }
  if (RELOAD_CODES.has(failure.code)) return general(failure.message, true);
  const description = describeFailure(failure, ['password']);
  return {
    ...NOTHING,
    passwordMessages: description.fieldMessages['password'] ?? [],
    generalMessages: description.generalMessages,
    retryAfterSeconds: description.retryAfterSeconds,
    offerReload: description.offerReload,
  };
}

export function refusalFor(failure: ApiFailure): ResetRefusal {
  switch (failure.kind) {
    case 'response':
      return refusalForResponse(failure);
    case 'account-changed':
      return general(failure.message, true);
    case 'signed-out':
      return { ...NOTHING, clearPassword: true };
    case 'network':
    case 'unexpected':
      return general(SERVER_UNREACHABLE);
  }
}

function isSignedOut(failure: ApiFailure): boolean {
  return (
    failure.kind === 'signed-out' ||
    (failure.kind === 'response' && failure.status === UNAUTHENTICATED)
  );
}

function epochOf(body: unknown): number | null {
  const epoch = isPlainObject(body) ? body['epoch'] : undefined;
  return typeof epoch === 'number' && Number.isInteger(epoch) && epoch >= 1 ? epoch : null;
}

function refused(refusal: ResetRefusal): ServerResetResult {
  return { confirmed: false, refusal };
}

async function settle(
  failure: ApiFailure,
  accountId: number,
  dependencies: ServerResetDependencies,
): Promise<ServerResetResult> {
  if (!isSignedOut(failure)) return refused(refusalFor(failure));
  const outcome = await dependencies.reauthenticate(accountId);
  return refused(outcome === 'same-account' ? { ...NOTHING, clearPassword: true } : NOTHING);
}

async function sendReset(
  epoch: number,
  accountId: number,
  dependencies: ServerResetDependencies,
): Promise<ServerResetResult> {
  const reset = await dependencies.client.send(
    'POST',
    '/api/progress/reset',
    { format: RESET_FORMAT, epoch },
    { asUser: accountId },
  );
  if (!reset.ok) {
    if (mayHaveHappened(reset.failure)) return refused(general(RESET_UNKNOWN));
    return settle(reset.failure, accountId, dependencies);
  }
  if (reset.status !== RESET_DONE || epochOf(reset.body) === null) {
    return refused(general(RESET_UNKNOWN));
  }
  return { confirmed: true };
}

export function createServerReset(dependencies: ServerResetDependencies): ServerReset {
  return async ({ password, signal }: ResetConfirmation) => {
    const accountId = dependencies.accountId();
    if (accountId === null) return refused(general(ACCOUNT_LOST, true));
    const confirmed = await confirmPassword(dependencies.client, accountId, password);
    if (signal?.aborted) return refused(NOTHING);
    if (!confirmed.ok) return settle(confirmed.failure, accountId, dependencies);
    const snapshot = await dependencies.client.get('/api/progress');
    if (signal?.aborted) return refused(NOTHING);
    if (!snapshot.ok) return settle(snapshot.failure, accountId, dependencies);
    const epoch = epochOf(snapshot.body);
    if (epoch === null) return refused(general(SERVER_UNREACHABLE));
    return sendReset(epoch, accountId, dependencies);
  };
}
