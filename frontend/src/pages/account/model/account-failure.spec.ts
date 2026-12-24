import { describe, expect, it } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import { describeAccountFailure, mayHaveHappened, passwordProblem } from './account-failure';

function response(
  status: number,
  code: string,
  message: string,
  fieldErrors: Record<string, string[]> = {},
): ApiFailure {
  return { kind: 'response', status, code, message, fieldErrors, retryAfterSeconds: null };
}

const DISABLED = 'Tu cuenta está deshabilitada. Consultá con quien administra el taller.';
const OWN_TEXT = 'La contraseña no es correcta.';

describe('describeAccountFailure', () => {
  it('shows the message of a disabled account and offers to reload', () => {
    expect(describeAccountFailure(response(403, 'account_disabled', DISABLED), [])).toEqual({
      fieldMessages: {},
      generalMessages: [DISABLED],
      retryAfterSeconds: null,
      offerReload: true,
      signedOut: false,
    });
  });

  it('keeps the reload of a session of another account', () => {
    const mismatch = response(
      409,
      'account_mismatch',
      'La sesión cambió de cuenta: recargá la página.',
    );
    expect(describeAccountFailure(mismatch, []).offerReload).toBe(true);
  });

  it('shows the message of the only admin without offering to reload', () => {
    const lastAdmin = response(409, 'last_admin', 'Tiene que quedar al menos un admin activo.');
    expect(describeAccountFailure(lastAdmin, [])).toMatchObject({
      generalMessages: ['Tiene que quedar al menos un admin activo.'],
      offerReload: false,
    });
  });

  it('puts the reasons of a visible field on that field', () => {
    const policy = response(422, 'validation_failed', 'Hay datos que corregir.', {
      password: ['Es una contraseña muy usada: elegí otra.', 'No puede contener tu nombre.'],
    });
    expect(describeAccountFailure(policy, ['password']).fieldMessages).toEqual({
      password: ['Es una contraseña muy usada: elegí otra.', 'No puede contener tu nombre.'],
    });
  });
});

describe('passwordProblem', () => {
  it('replaces the text of a refused password, which talks about an email', () => {
    const refused = response(422, 'auth_failed', 'El email o la contraseña no son correctos.');
    expect(passwordProblem(refused, OWN_TEXT)).toBe(OWN_TEXT);
  });

  it('keeps the message of the server when the confirmation expired', () => {
    const expired = response(
      423,
      'password_confirmation_required',
      'Confirmá tu contraseña para continuar.',
    );
    expect(passwordProblem(expired, OWN_TEXT)).toBe('Confirmá tu contraseña para continuar.');
  });

  it('leaves every other failure to the general handling', () => {
    expect(
      passwordProblem(response(422, 'validation_failed', 'Hay datos que corregir.'), OWN_TEXT),
    ).toBeNull();
    expect(
      passwordProblem(
        response(
          429,
          'too_many_requests',
          'Demasiados intentos. Esperá un momento antes de volver a probar.',
        ),
        OWN_TEXT,
      ),
    ).toBeNull();
    expect(passwordProblem({ kind: 'network' }, OWN_TEXT)).toBeNull();
    expect(passwordProblem({ kind: 'signed-out' }, OWN_TEXT)).toBeNull();
  });
});

describe('mayHaveHappened', () => {
  it('doubts a lost answer, a strange one and a failure of the server', () => {
    expect(mayHaveHappened({ kind: 'network' })).toBe(true);
    expect(mayHaveHappened({ kind: 'unexpected', status: 200 })).toBe(true);
    expect(mayHaveHappened(response(500, 'server_error', 'Algo salió mal.'))).toBe(true);
  });

  it('trusts a refusal', () => {
    expect(mayHaveHappened(response(409, 'last_admin', 'No.'))).toBe(false);
    expect(mayHaveHappened(response(422, 'auth_failed', 'No.'))).toBe(false);
    expect(mayHaveHappened({ kind: 'signed-out' })).toBe(false);
  });
});
