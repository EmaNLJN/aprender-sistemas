import { describe, expect, it } from 'vitest';
import type { ApiFailure, ApiResult } from '../../../shared/api/http';
import { decidePoll, decideSubmit } from './run-decisions';
import { parseServerRun } from './server-run';
import { runBodyFactory, waitingRunBody, withData } from './server-run.factory';

type ResponseFailure = Extract<ApiFailure, { kind: 'response' }>;

const NOW = new Date(2026, 9, 28, 10, 15, 0);
const NETWORK_TEXT =
  'No se pudo conectar con el taller. Revisá tu conexión. Podés seguir leyendo y resolviendo las preguntas sin conexión.';
const SESSION_TEXT = 'Tu sesión venció: volvé a ingresar para ejecutar. Tu código sigue guardado.';
const UNREADABLE_TEXT = 'El taller devolvió una respuesta que no se pudo leer. Volvé a intentar.';

function apiError(
  status: number,
  code: string,
  message: string,
  extra: Partial<ResponseFailure> = {},
): ApiResult {
  return {
    ok: false,
    failure: {
      kind: 'response',
      status,
      code,
      message,
      fieldErrors: {},
      retryAfterSeconds: null,
      ...extra,
    },
  };
}

const QUEUED = withData(waitingRunBody('queued', 1));

describe('decideSubmit (A4 FR-003, FR-010 to FR-012 and FR-037)', () => {
  it('accepts a readable run, and stops on an unreadable one', () => {
    expect(decideSubmit({ ok: true, status: 202, body: QUEUED }, NOW)).toEqual({
      kind: 'accepted',
      run: parseServerRun(QUEUED),
    });
    expect(decideSubmit({ ok: true, status: 202, body: { data: {} } }, NOW)).toEqual({
      kind: 'stop',
      message: UNREADABLE_TEXT,
      signIn: false,
    });
  });

  it('retries a lost network and a 5xx without the error of the API', () => {
    expect(decideSubmit({ ok: false, failure: { kind: 'network' } }, NOW)).toEqual({
      kind: 'retry',
      message: NETWORK_TEXT,
    });
    expect(decideSubmit({ ok: false, failure: { kind: 'unexpected', status: 502 } }, NOW)).toEqual({
      kind: 'retry',
      message:
        'El taller no está disponible ahora. Tu código sigue guardado; volvé a intentar más tarde.',
    });
  });

  it('retries a server_error with its message', () => {
    const message = 'Algo salió mal de nuestro lado. Probá de nuevo en un rato.';

    expect(decideSubmit(apiError(500, 'server_error', message), NOW)).toEqual({
      kind: 'retry',
      message,
    });
  });

  it('waits its turn for the active quota and for a full queue, with their default waits', () => {
    const active = 'Ya tenés una ejecución en curso: esperá a que termine.';
    const full = 'El taller está ocupado ahora mismo: reintentá en unos segundos.';

    expect(
      decideSubmit(
        apiError(429, 'quota_exceeded', active, { quota: 'active', retryAfterSeconds: 3 }),
        NOW,
      ),
    ).toEqual({ kind: 'wait-turn', retryAfterSeconds: 3, message: active });
    expect(decideSubmit(apiError(429, 'quota_exceeded', active, { quota: 'active' }), NOW)).toEqual(
      {
        kind: 'wait-turn',
        retryAfterSeconds: 3,
        message: active,
      },
    );
    expect(decideSubmit(apiError(503, 'queue_full', full), NOW)).toEqual({
      kind: 'wait-turn',
      retryAfterSeconds: 10,
      message: full,
    });
  });

  it.for([
    [
      'per_minute',
      'Hiciste demasiadas ejecuciones en el último minuto: esperá un momento.',
      40,
      'Hiciste demasiadas ejecuciones en el último minuto: esperá un momento. Podés volver a ejecutar en 40 s.',
    ],
    [
      'per_day',
      'Llegaste al máximo de ejecuciones de las últimas 24 horas.',
      7200,
      'Llegaste al máximo de ejecuciones de las últimas 24 horas. Podés volver a ejecutar a las 12:15.',
    ],
    [
      'sandbox_time',
      'Llegaste al máximo de tiempo de ejecución de las últimas 24 horas.',
      600,
      'Llegaste al máximo de tiempo de ejecución de las últimas 24 horas. Podés volver a ejecutar en 10 min.',
    ],
  ] as const)(
    'stops on the %s quota with the message and when to run again',
    ([quota, message, seconds, text]) => {
      expect(
        decideSubmit(
          apiError(429, 'quota_exceeded', message, { quota, retryAfterSeconds: seconds }),
          NOW,
        ),
      ).toEqual({ kind: 'stop', message: text, signIn: false });
    },
  );

  it('stops on too_many_requests without retrying', () => {
    const message = 'Demasiados intentos. Esperá un momento antes de volver a probar.';

    expect(
      decideSubmit(apiError(429, 'too_many_requests', message, { retryAfterSeconds: 50 }), NOW),
    ).toEqual({
      kind: 'stop',
      message: `${message} Podés volver a ejecutar en 50 s.`,
      signIn: false,
    });
  });

  it('asks to sign in on a 401 and on a session that is gone', () => {
    const expected = { kind: 'stop', message: SESSION_TEXT, signIn: true };

    expect(
      decideSubmit(apiError(401, 'unauthenticated', 'Iniciá sesión para continuar.'), NOW),
    ).toEqual(expected);
    expect(decideSubmit({ ok: false, failure: { kind: 'signed-out' } }, NOW)).toEqual(expected);
  });

  it.for([
    [409, 'account_mismatch', 'La sesión cambió de cuenta: recargá la página.'],
    [
      403,
      'account_disabled',
      'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
    ],
    [403, 'email_unverified', 'Verificá tu email para continuar.'],
    [
      422,
      'client_run_id_reused',
      'Ese identificador de ejecución ya se usó con otro código, otro ejercicio u otra prueba propia.',
    ],
  ] as const)('stops on %i %s with the message of the API', ([status, code, message]) => {
    expect(decideSubmit(apiError(status, code, message), NOW)).toEqual({
      kind: 'stop',
      message,
      signIn: false,
    });
  });

  it('stops on a changed account with the message the client brought', () => {
    const message = 'La página venció: recargala e intentá de nuevo.';

    expect(decideSubmit({ ok: false, failure: { kind: 'account-changed', message } }, NOW)).toEqual(
      {
        kind: 'stop',
        message,
        signIn: false,
      },
    );
  });

  it('suggests reloading when the server retired the exercise', () => {
    const result = apiError(422, 'validation_failed', 'Hay datos que corregir.', {
      fieldErrors: { exerciseId: ['El ejercicio no existe o está retirado.'] },
    });

    expect(decideSubmit(result, NOW)).toEqual({
      kind: 'stop',
      message:
        'El ejercicio no existe o está retirado. Recargá la página para traer el contenido al día.',
      signIn: false,
    });
  });

  it('adds the first message of a field to another validation error', () => {
    const result = apiError(422, 'validation_failed', 'Hay datos que corregir.', {
      fieldErrors: { customTest: ['La prueba propia no puede pasar de 3000 caracteres.'] },
    });

    expect(decideSubmit(result, NOW)).toMatchObject({
      message: 'Hay datos que corregir. La prueba propia no puede pasar de 3000 caracteres.',
    });
  });

  it('stops on a 4xx without the error of the API with its HTTP status', () => {
    expect(decideSubmit({ ok: false, failure: { kind: 'unexpected', status: 413 } }, NOW)).toEqual({
      kind: 'stop',
      message:
        'El taller rechazó la solicitud (HTTP 413). Volvé a intentar; si se repite, recargá la página.',
      signIn: false,
    });
    expect(
      decideSubmit({ ok: false, failure: { kind: 'unexpected', status: 200 } }, NOW),
    ).toMatchObject({
      message: UNREADABLE_TEXT,
    });
  });
});

describe('decidePoll (A4 FR-005 and FR-013)', () => {
  const FINISHED = withData(runBodyFactory.build());

  it('reads a run, and stops on an unreadable one', () => {
    expect(decidePoll({ ok: true, status: 200, body: FINISHED })).toEqual({
      kind: 'run',
      run: parseServerRun(FINISHED),
    });
    expect(decidePoll({ ok: true, status: 200, body: {} })).toEqual({
      kind: 'stop',
      message: UNREADABLE_TEXT,
      signIn: false,
    });
  });

  it('keeps polling after a lost network, a 5xx and a 429, with the Retry-After when it came', () => {
    expect(decidePoll({ ok: false, failure: { kind: 'network' } })).toEqual({
      kind: 'retry',
      retryAfterSeconds: null,
    });
    expect(decidePoll({ ok: false, failure: { kind: 'unexpected', status: 429 } })).toEqual({
      kind: 'retry',
      retryAfterSeconds: null,
    });
    expect(decidePoll({ ok: false, failure: { kind: 'unexpected', status: 504 } })).toEqual({
      kind: 'retry',
      retryAfterSeconds: null,
    });
    expect(
      decidePoll(
        apiError(429, 'too_many_requests', 'Demasiados intentos.', { retryAfterSeconds: 5 }),
      ),
    ).toEqual({ kind: 'retry', retryAfterSeconds: 5 });
    expect(decidePoll(apiError(500, 'server_error', 'Algo salió mal de nuestro lado.'))).toEqual({
      kind: 'retry',
      retryAfterSeconds: null,
    });
  });

  it('stops and asks to sign in on a 401', () => {
    expect(decidePoll(apiError(401, 'unauthenticated', 'Iniciá sesión para continuar.'))).toEqual({
      kind: 'stop',
      message: SESSION_TEXT,
      signIn: true,
    });
  });

  it('stops on a 403 and a 404 with the message of the API', () => {
    expect(decidePoll(apiError(404, 'not_found', 'No existe lo que pedís.'))).toEqual({
      kind: 'stop',
      message: 'No existe lo que pedís.',
      signIn: false,
    });
    expect(
      decidePoll(
        apiError(
          403,
          'account_disabled',
          'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
        ),
      ),
    ).toMatchObject({ kind: 'stop', signIn: false });
  });

  it('stops on a 4xx without the error of the API with its HTTP status', () => {
    expect(decidePoll({ ok: false, failure: { kind: 'unexpected', status: 404 } })).toEqual({
      kind: 'stop',
      message:
        'El taller rechazó la solicitud (HTTP 404). Volvé a intentar; si se repite, recargá la página.',
      signIn: false,
    });
  });
});
