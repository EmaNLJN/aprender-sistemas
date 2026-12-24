import { describe, expect, it } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import {
  ACCOUNT_GONE,
  FORBIDDEN_HINT,
  MAYBE_DONE,
  needsPassword,
  reactionTo,
  staleList,
  unconfirmedIfLost,
} from './react-to-failure';

function response(status: number, code: string, message: string): ApiFailure {
  return { kind: 'response', status, code, message, fieldErrors: {}, retryAfterSeconds: null };
}

const FORBIDDEN = response(403, 'forbidden', 'No tenés permiso para hacer esto.');
const LAST_ADMIN = response(409, 'last_admin', 'Tiene que quedar al menos un admin activo.');

describe('reactionTo', () => {
  it('asks to sign in again on a 401 and on a renewed session without an account', () => {
    expect(
      reactionTo(response(401, 'unauthenticated', 'Iniciá sesión para continuar.'), ''),
    ).toEqual({
      kind: 'sign-in',
    });
    expect(reactionTo({ kind: 'signed-out' }, '')).toEqual({ kind: 'sign-in' });
  });

  it('goes back to the access when the own account was disabled', () => {
    const disabled = response(
      403,
      'account_disabled',
      'Tu cuenta está deshabilitada. Consultá con quien administra el taller.',
    );
    expect(reactionTo(disabled, '')).toEqual({ kind: 'reload' });
  });

  it('explains a lost role and offers to reload', () => {
    expect(reactionTo(FORBIDDEN, '')).toMatchObject({
      kind: 'show',
      description: {
        generalMessages: ['No tenés permiso para hacer esto.', FORBIDDEN_HINT],
        offerReload: true,
      },
    });
  });

  it('says that the target is gone on a 404', () => {
    const gone = response(404, 'not_found', 'No existe lo que pedís.');
    expect(reactionTo(gone, ACCOUNT_GONE)).toMatchObject({
      description: { generalMessages: ['Esa cuenta ya no existe.'] },
    });
  });

  it('shows the message of the server for the last admin', () => {
    expect(reactionTo(LAST_ADMIN, '')).toMatchObject({
      description: { generalMessages: ['Tiene que quedar al menos un admin activo.'] },
    });
  });
});

describe('needsPassword and staleList', () => {
  it('recognizes the 423 of the reconfirmed password', () => {
    const locked = response(
      423,
      'password_confirmation_required',
      'Confirmá tu contraseña para continuar.',
    );
    expect(needsPassword(locked)).toBe(true);
    expect(needsPassword(FORBIDDEN)).toBe(false);
  });

  it('asks for the page again after a 404, a 422 or the last admin, and not after a 429', () => {
    expect(staleList(LAST_ADMIN)).toBe(true);
    expect(staleList(response(404, 'not_found', ''))).toBe(true);
    expect(staleList(response(422, 'validation_failed', ''))).toBe(true);
    expect(staleList(response(429, 'too_many_requests', ''))).toBe(false);
  });

  it('asks for the page again when the answer was lost', () => {
    expect(staleList({ kind: 'network' })).toBe(true);
    expect(staleList({ kind: 'unexpected', status: 504 })).toBe(true);
    expect(staleList(response(500, 'server_error', ''))).toBe(true);
    expect(staleList({ kind: 'account-changed', message: '' })).toBe(false);
  });
});

describe('a lost answer to a change', () => {
  const MAYBE =
    'Puede que se haya hecho igual: volvimos a pedir la lista para que veas cómo quedó.';

  it.each<ApiFailure>([
    { kind: 'network' },
    { kind: 'unexpected', status: 504 },
    response(503, 'unavailable', 'El taller no está disponible.'),
  ])('says that the change may have been made: $kind', (failure) => {
    expect(MAYBE_DONE).toBe(MAYBE);
    const reaction = reactionTo(unconfirmedIfLost(failure), '');
    expect(reaction.kind === 'show' && reaction.description.generalMessages).toHaveLength(2);
    expect(reaction).toMatchObject({
      description: { generalMessages: [expect.any(String), MAYBE] },
    });
  });

  it('adds nothing to an answer of the server, nor to a load', () => {
    expect(unconfirmedIfLost(LAST_ADMIN)).toEqual(LAST_ADMIN);
    const reaction = reactionTo({ kind: 'network' }, '');
    expect(reaction.kind === 'show' && reaction.description.generalMessages).toHaveLength(1);
  });
});
