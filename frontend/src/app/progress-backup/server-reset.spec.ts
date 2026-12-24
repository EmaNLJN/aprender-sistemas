import { describe, expect, it, vi } from 'vitest';
import type { ReauthenticationOutcome } from '../../features/sign-in';
import { createApiClient, type ApiFailure } from '../../shared/api/http';
import { apiErrorBodyFactory } from '../../shared/api/http/api-error.factory';
import { createFakeFetch, type FakeReply } from '../../shared/api/http/fake-fetch';
import {
  ACCOUNT_LOST,
  EPOCH_MOVED,
  RESET_UNKNOWN,
  SERVER_UNREACHABLE,
  createServerReset,
  refusalFor,
} from './server-reset';

const CONFIRMED: FakeReply = { status: 201, json: {} };
const SIGNED_OUT = errorReply(401, 'unauthenticated', 'Tu sesión venció.');
const SNAPSHOT: FakeReply = {
  status: 200,
  json: { userId: 41, epoch: 7, revision: 3, resetAt: null },
};
const RESET: FakeReply = { status: 200, json: { epoch: 8, revision: 4 } };
const NOTHING = {
  passwordMessages: [],
  generalMessages: [],
  retryAfterSeconds: null,
  offerReload: false,
  clearPassword: false,
};
const SERVER_AUTH_FAILED = 'El email o la contraseña no son correctos.';

function errorReply(status: number, code: string, message: string): FakeReply {
  return { status, json: apiErrorBodyFactory.build({ code, message }) };
}

function response(
  status: number,
  code: string,
  message: string,
  extra: { fieldErrors?: Record<string, string[]>; retryAfterSeconds?: number } = {},
): ApiFailure {
  return {
    kind: 'response',
    status,
    code,
    message,
    fieldErrors: extra.fieldErrors ?? {},
    retryAfterSeconds: extra.retryAfterSeconds ?? null,
  };
}

function stepWith(
  replies: readonly (FakeReply | 'network-error')[],
  options: { accountId?: number | null; outcome?: ReauthenticationOutcome } = {},
) {
  const fake = createFakeFetch(replies);
  const client = createApiClient({ fetch: fake.fetch, readCookies: () => 'XSRF-TOKEN=abc%3D' });
  const reauthenticate = vi.fn(
    async (): Promise<ReauthenticationOutcome> => options.outcome ?? 'same-account',
  );
  const step = createServerReset({
    client,
    accountId: () => (options.accountId === undefined ? 41 : options.accountId),
    reauthenticate,
  });
  return { step, calls: fake.calls, reauthenticate };
}

describe('createServerReset', () => {
  it('confirms the password, reads the epoch and resets with it, in that order', async () => {
    const { step, calls } = stepWith([CONFIRMED, SNAPSHOT, RESET]);
    expect(await step({ password: 'secreta' })).toEqual({ confirmed: true });
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /api/auth/confirm-password',
      'GET /api/progress',
      'POST /api/progress/reset',
    ]);
    expect(calls.map((call) => call.body)).toEqual([
      { password: 'secreta' },
      undefined,
      { format: 2, epoch: 7 },
    ]);
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
    expect(calls[1]?.headers['x-taller-user']).toBeUndefined();
    expect(calls[2]?.headers['x-taller-user']).toBe('41');
    expect(calls[2]?.headers['x-xsrf-token']).toBe('abc=');
  });

  it('asks nothing without an account and offers to reload', async () => {
    const { step, calls } = stepWith([CONFIRMED], { accountId: null });
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, generalMessages: [ACCOUNT_LOST], offerReload: true },
    });
    expect(calls).toEqual([]);
  });

  it('stops after a refused confirmation and shows the message on the password', async () => {
    const { step, calls } = stepWith([errorReply(422, 'auth_failed', SERVER_AUTH_FAILED)]);
    expect(await step({ password: 'mala' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, passwordMessages: ['La contraseña no es correcta.'] },
    });
    expect(calls).toHaveLength(1);
  });

  it('does not reset when the snapshot has no valid epoch', async () => {
    const { step, calls } = stepWith([CONFIRMED, { status: 200, json: { userId: 41, epoch: 0 } }]);
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, generalMessages: [SERVER_UNREACHABLE] },
    });
    expect(calls).toHaveLength(2);
  });

  it('asks to sign in again after a 401 and, with the same account, empties the password', async () => {
    const { step, calls, reauthenticate } = stepWith([
      CONFIRMED,
      errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
    ]);
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, clearPassword: true },
    });
    expect(reauthenticate).toHaveBeenCalledWith(41);
    expect(calls).toHaveLength(2);
  });

  it('shows nothing when another account signed in, because the document reloads', async () => {
    const { step } = stepWith(
      [errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.')],
      {
        outcome: 'reloading',
      },
    );
    expect(await step({ password: 'secreta' })).toEqual({ confirmed: false, refusal: NOTHING });
  });

  it('Review Focus 3: renews the CSRF token once and resets once when it expires before the reset', async () => {
    const session: FakeReply = {
      status: 200,
      json: {
        user: {
          id: 41,
          name: 'Ana Pérez',
          email: 'ana@x.com',
          role: 'student',
          privacyAccepted: true,
        },
      },
    };
    const { step, calls } = stepWith([
      CONFIRMED,
      SNAPSHOT,
      errorReply(419, 'csrf_token_mismatch', 'La página venció: recargala e intentá de nuevo.'),
      session,
      RESET,
    ]);
    expect(await step({ password: 'secreta' })).toEqual({ confirmed: true });
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /api/auth/confirm-password',
      'GET /api/progress',
      'POST /api/progress/reset',
      'GET /api/session',
      'POST /api/progress/reset',
    ]);
  });
});

describe('createServerReset keeps the local progress unless the reset answers 200', () => {
  const SESSION_EXPIRED = errorReply(419, 'csrf_token_mismatch', 'La página venció.');
  const sessionOf = (id: number | null): FakeReply => ({
    status: 200,
    json: {
      user:
        id === null
          ? null
          : { id, name: 'Ana Pérez', email: 'ana@x.com', role: 'student', privacyAccepted: true },
    },
  });
  const unreachable = { ...NOTHING, generalMessages: [SERVER_UNREACHABLE] };
  const unknown = {
    ...NOTHING,
    generalMessages: [
      'No sabemos si se llegó a borrar tu progreso de la cuenta: el taller no respondió. En este navegador no se borró nada; probá de nuevo para terminar.',
    ],
  };
  const SERVER_BROKE = errorReply(500, 'server_error', 'Algo salió mal de nuestro lado.');
  const BAD_GATEWAY: FakeReply = { status: 502, text: '<html></html>' };

  it.each<[string, FakeReply | 'network-error']>([
    ['201', { status: 201, json: { epoch: 8, revision: 4 } }],
    ['204', { status: 204 }],
    ['a 200 page that is not JSON', { status: 200, text: '<html></html>' }],
    ['500', SERVER_BROKE],
    ['502 from the proxy', BAD_GATEWAY],
    ['a network error', 'network-error'],
    ['a 200 without an epoch', { status: 200, json: {} }],
    ['a 200 with an empty body', { status: 200 }],
    ['a 200 with an epoch that is not one', { status: 200, json: { epoch: 0, revision: 4 } }],
  ])('says it does not know whether a reset answered with %s happened', async (_name, reply) => {
    const { step } = stepWith([CONFIRMED, SNAPSHOT, reply]);
    expect(await step({ password: 'secreta' })).toEqual({ confirmed: false, refusal: unknown });
    expect(RESET_UNKNOWN).toBe(unknown.generalMessages[0]);
  });

  it.each<[string, readonly (FakeReply | 'network-error')[]]>([
    ['the confirmation gets no answer', ['network-error']],
    ['the confirmation answers 500', [SERVER_BROKE]],
    ['the epoch read gets no answer', [CONFIRMED, 'network-error']],
    ['the epoch read answers 502', [CONFIRMED, BAD_GATEWAY]],
  ])('says that nothing was erased when %s', async (_name, replies) => {
    const { step } = stepWith(replies);
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: unreachable,
    });
  });

  it('finishes on the second attempt, with the epoch the lost reset left', async () => {
    const { step, calls } = stepWith([
      CONFIRMED,
      SNAPSHOT,
      'network-error',
      CONFIRMED,
      { status: 200, json: { userId: 41, epoch: 8, revision: 4, resetAt: null } },
      { status: 200, json: { epoch: 9, revision: 5 } },
    ]);
    expect(await step({ password: 'secreta' })).toEqual({ confirmed: false, refusal: unknown });
    expect(await step({ password: 'secreta' })).toEqual({ confirmed: true });
    expect(calls[5]?.body).toEqual({ format: 2, epoch: 8 });
  });

  it('does not confirm when another tab moved the epoch', async () => {
    const { step } = stepWith([
      CONFIRMED,
      SNAPSHOT,
      errorReply(409, 'epoch_mismatch', 'Tu progreso se borró desde otro dispositivo.'),
    ]);
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, generalMessages: [EPOCH_MOVED] },
    });
  });

  it('does not retry the reset when the renewed session belongs to another account', async () => {
    const { step, calls } = stepWith([CONFIRMED, SNAPSHOT, SESSION_EXPIRED, sessionOf(99), RESET]);
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, generalMessages: ['La página venció.'], offerReload: true },
    });
    expect(calls).toHaveLength(4);
  });

  it('asks to sign in again when the session is gone after a 419', async () => {
    const { step, calls, reauthenticate } = stepWith([
      CONFIRMED,
      SNAPSHOT,
      SESSION_EXPIRED,
      sessionOf(null),
      RESET,
    ]);
    expect(await step({ password: 'secreta' })).toEqual({
      confirmed: false,
      refusal: { ...NOTHING, clearPassword: true },
    });
    expect(reauthenticate).toHaveBeenCalledWith(41);
    expect(calls).toHaveLength(4);
  });

  it('does not reset when the session expires while reading the epoch', async () => {
    const { step, calls, reauthenticate } = stepWith([
      CONFIRMED,
      errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
      RESET,
    ]);
    await step({ password: 'secreta' });
    expect(reauthenticate).toHaveBeenCalledWith(41);
    expect(calls).toHaveLength(2);
  });
});

describe('createServerReset when the confirmation is abandoned', () => {
  function abandonedAt(path: string, replies = [CONFIRMED, SNAPSHOT, RESET]) {
    const fake = createFakeFetch(replies);
    const controller = new AbortController();
    const reauthenticate = vi.fn(async () => 'same-account' as const);
    const client = createApiClient({
      fetch: (input, init) => {
        if (input === path) controller.abort();
        return fake.fetch(input, init);
      },
      readCookies: () => 'XSRF-TOKEN=abc',
    });
    const step = createServerReset({
      client,
      accountId: () => 41,
      reauthenticate,
    });
    const result = step({ password: 'secreta', signal: controller.signal });
    return { result, calls: fake.calls, reauthenticate };
  }

  it.each([
    ['/api/auth/confirm-password', [SIGNED_OUT]],
    ['/api/progress', [CONFIRMED, SIGNED_OUT]],
  ])('asks nobody to sign in for a %s that was abandoned', async (path, replies) => {
    const { result, reauthenticate } = abandonedAt(path, replies);
    expect(await result).toEqual({ confirmed: false, refusal: NOTHING });
    expect(reauthenticate).not.toHaveBeenCalled();
  });

  it.each([
    ['the password is being confirmed', '/api/auth/confirm-password', 1],
    ['the epoch is being read', '/api/progress', 2],
  ])('does not send the reset when it is abandoned while %s', async (_name, path, sent) => {
    const { result, calls } = abandonedAt(path);
    expect(await result).toEqual({ confirmed: false, refusal: NOTHING });
    expect(calls).toHaveLength(sent);
  });

  it('keeps the answer of a reset that was already sent', async () => {
    const { result, calls } = abandonedAt('/api/progress/reset');
    expect(await result).toEqual({ confirmed: true });
    expect(calls).toHaveLength(3);
  });
});

describe('refusalFor', () => {
  it.each([
    ['no network', { kind: 'network' } as ApiFailure],
    ['an answer that is not JSON', { kind: 'unexpected', status: 502 } as ApiFailure],
    [
      'a server error',
      response(500, 'server_error', 'Algo salió mal de nuestro lado. Probá de nuevo en un rato.'),
    ],
    [
      'content not imported',
      response(503, 'content_not_imported', 'Todavía no hay contenido importado.'),
    ],
  ])('says that the server does not answer for %s', (_name, failure) => {
    expect(refusalFor(failure)).toEqual({ ...NOTHING, generalMessages: [SERVER_UNREACHABLE] });
  });

  it('says that another tab or device reset first', () => {
    const failure = response(
      409,
      'epoch_mismatch',
      'Tu progreso se borró desde otro dispositivo. Se cargará el estado nuevo.',
    );
    expect(refusalFor(failure)).toEqual({ ...NOTHING, generalMessages: [EPOCH_MOVED] });
  });

  it('says on the field that the password is wrong, with the text every confirmation uses', () => {
    expect(refusalFor(response(422, 'auth_failed', SERVER_AUTH_FAILED))).toEqual({
      ...NOTHING,
      passwordMessages: ['La contraseña no es correcta.'],
    });
  });

  it('asks for the password again after a 423 password_confirmation_required', () => {
    const message = 'Confirmá tu contraseña para continuar.';
    expect(refusalFor(response(423, 'password_confirmation_required', message))).toEqual({
      ...NOTHING,
      passwordMessages: [message],
    });
  });

  it.each([
    [
      409,
      'client_outdated',
      'Esta pestaña quedó vieja. Recargá la página para seguir sincronizando.',
    ],
    [
      403,
      'account_disabled',
      'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
    ],
    [409, 'account_mismatch', 'La sesión cambió de cuenta: recargá la página.'],
  ])('offers to reload after a %i %s', (status, code, message) => {
    expect(refusalFor(response(status, code, message))).toEqual({
      ...NOTHING,
      generalMessages: [message],
      offerReload: true,
    });
  });

  it('offers to reload when the session came back with another account', () => {
    const message = 'La sesión cambió de cuenta: recargá la página.';
    expect(refusalFor({ kind: 'account-changed', message })).toEqual({
      ...NOTHING,
      generalMessages: [message],
      offerReload: true,
    });
  });

  it('shows the wait of a 429 and keeps its seconds', () => {
    const message = 'Demasiados intentos. Esperá un momento antes de volver a probar.';
    expect(
      refusalFor(response(429, 'too_many_requests', message, { retryAfterSeconds: 120 })),
    ).toEqual({
      ...NOTHING,
      generalMessages: [message, 'Podés volver a intentar en 2 minutos.'],
      retryAfterSeconds: 120,
    });
  });

  it('shows the message of an unverified email', () => {
    const message = 'Verificá tu email para continuar.';
    expect(refusalFor(response(403, 'email_unverified', message))).toEqual({
      ...NOTHING,
      generalMessages: [message],
    });
  });

  it('puts the password errors of a 422 on the field', () => {
    const failure = response(422, 'validation_failed', 'Hay datos que corregir.', {
      fieldErrors: { password: ['El campo contraseña es obligatorio.'] },
    });
    expect(refusalFor(failure)).toEqual({
      ...NOTHING,
      passwordMessages: ['El campo contraseña es obligatorio.'],
    });
  });

  it('empties the password when the session is gone', () => {
    expect(refusalFor({ kind: 'signed-out' })).toEqual({ ...NOTHING, clearPassword: true });
  });
});
