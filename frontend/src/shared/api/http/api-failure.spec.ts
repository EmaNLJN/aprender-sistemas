import { describe, expect, it } from 'vitest';
import { mayHaveHappened, type ApiFailure } from './api-failure';

function response(status: number, code: string, message: string): ApiFailure {
  return { kind: 'response', status, code, message, fieldErrors: {}, retryAfterSeconds: null };
}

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

  it('trusts a workshop that says it cannot send mail, which refuses before it starts', () => {
    expect(mayHaveHappened(response(503, 'mail_unavailable', 'No.'))).toBe(false);
    expect(mayHaveHappened(response(503, 'queue_full', 'No.'))).toBe(true);
  });
});
