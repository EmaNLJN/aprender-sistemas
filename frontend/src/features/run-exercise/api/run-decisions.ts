import type { ApiFailure, ApiResult } from '../../../shared/api/http';
import { retryHint } from './retry-hint';
import { parseServerRun, type ServerRun } from './server-run';

export const NETWORK =
  'No se pudo conectar con el taller. Revisá tu conexión. Podés seguir leyendo y resolviendo las preguntas sin conexión.';
export const UNAVAILABLE =
  'El taller no está disponible ahora. Tu código sigue guardado; volvé a intentar más tarde.';
export const UNREADABLE = 'El taller devolvió una respuesta que no se pudo leer. Volvé a intentar.';
export const SESSION_EXPIRED =
  'Tu sesión venció: volvé a ingresar para ejecutar. Tu código sigue guardado.';
export const OFFLINE_START =
  'El taller abrió con la copia guardada, sin conexión con el servidor. Recargá la página para ejecutar; tu código sigue guardado.';
export const RELOAD_CONTENT = 'Recargá la página para traer el contenido al día.';

export function rejected(status: number): string {
  return `El taller rechazó la solicitud (HTTP ${status}). Volvé a intentar; si se repite, recargá la página.`;
}

export type SubmitDecision =
  | { readonly kind: 'accepted'; readonly run: ServerRun }
  | { readonly kind: 'retry'; readonly message: string }
  | { readonly kind: 'wait-turn'; readonly retryAfterSeconds: number; readonly message: string }
  | { readonly kind: 'stop'; readonly message: string; readonly signIn: boolean };

export type PollDecision =
  | { readonly kind: 'run'; readonly run: ServerRun }
  | { readonly kind: 'retry'; readonly retryAfterSeconds: number | null }
  | { readonly kind: 'stop'; readonly message: string; readonly signIn: boolean };

type ResponseFailure = Extract<ApiFailure, { kind: 'response' }>;

const ACTIVE_RETRY_AFTER = 3;
const QUEUE_FULL_RETRY_AFTER = 10;

function stop(message: string, signIn = false) {
  return { kind: 'stop', message, signIn } as const;
}

function isServerFailure(status: number): boolean {
  return status >= 500;
}

function withRetryHint(failure: ResponseFailure, now: Date): string {
  if (failure.retryAfterSeconds === null) return failure.message;
  return `${failure.message} ${retryHint(failure.retryAfterSeconds, now)}`;
}

function validationMessage(failure: ResponseFailure): string {
  const retired = failure.fieldErrors.exerciseId?.[0];
  if (retired !== undefined) return `${retired} ${RELOAD_CONTENT}`;
  const first = Object.values(failure.fieldErrors).flat()[0];
  return first === undefined ? failure.message : `${failure.message} ${first}`;
}

function turnOf(failure: ResponseFailure): SubmitDecision | null {
  if (failure.code === 'queue_full')
    return {
      kind: 'wait-turn',
      retryAfterSeconds: failure.retryAfterSeconds ?? QUEUE_FULL_RETRY_AFTER,
      message: failure.message,
    };
  if (failure.code === 'quota_exceeded' && failure.quota === 'active')
    return {
      kind: 'wait-turn',
      retryAfterSeconds: failure.retryAfterSeconds ?? ACTIVE_RETRY_AFTER,
      message: failure.message,
    };
  return null;
}

function submitResponse(failure: ResponseFailure, now: Date): SubmitDecision {
  if (failure.status === 401) return stop(SESSION_EXPIRED, true);
  const turn = turnOf(failure);
  if (turn !== null) return turn;
  if (failure.status === 429) return stop(withRetryHint(failure, now));
  if (isServerFailure(failure.status)) return { kind: 'retry', message: failure.message };
  if (failure.status === 422) return stop(validationMessage(failure));
  return stop(failure.message);
}

function submitUnexpected(status: number): SubmitDecision {
  if (status >= 200 && status < 300) return stop(UNREADABLE);
  if (isServerFailure(status)) return { kind: 'retry', message: UNAVAILABLE };
  return stop(rejected(status));
}

function readRun(body: unknown): ServerRun | null {
  return parseServerRun(body);
}

export function decideSubmit(result: ApiResult, now: Date): SubmitDecision {
  if (result.ok) {
    const run = readRun(result.body);
    return run === null ? stop(UNREADABLE) : { kind: 'accepted', run };
  }
  const { failure } = result;
  switch (failure.kind) {
    case 'network':
      return { kind: 'retry', message: NETWORK };
    case 'signed-out':
      return stop(SESSION_EXPIRED, true);
    case 'account-changed':
      return stop(failure.message);
    case 'unexpected':
      return submitUnexpected(failure.status);
    case 'response':
      return submitResponse(failure, now);
  }
}

function pollResponse(failure: ResponseFailure): PollDecision {
  if (failure.status === 401) return stop(SESSION_EXPIRED, true);
  if (failure.status === 429 || isServerFailure(failure.status))
    return { kind: 'retry', retryAfterSeconds: failure.retryAfterSeconds };
  return stop(failure.message);
}

function pollUnexpected(status: number): PollDecision {
  if (status >= 200 && status < 300) return stop(UNREADABLE);
  if (status === 429 || isServerFailure(status)) return { kind: 'retry', retryAfterSeconds: null };
  return stop(rejected(status));
}

export function decidePoll(result: ApiResult): PollDecision {
  if (result.ok) {
    const run = readRun(result.body);
    return run === null ? stop(UNREADABLE) : { kind: 'run', run };
  }
  const { failure } = result;
  switch (failure.kind) {
    case 'network':
      return { kind: 'retry', retryAfterSeconds: null };
    case 'signed-out':
      return stop(SESSION_EXPIRED, true);
    case 'account-changed':
      return stop(failure.message);
    case 'unexpected':
      return pollUnexpected(failure.status);
    case 'response':
      return pollResponse(failure);
  }
}
