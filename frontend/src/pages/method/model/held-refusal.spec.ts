import { afterEach, describe, expect, it } from 'vitest';
import { forgetRefusal, holdRefusal, waitAt } from './held-refusal';

const NOW = Date.UTC(2026, 11, 24, 12);
const TOO_MANY = {
  passwordMessages: [],
  generalMessages: ['Demasiados intentos.', 'Podés volver a intentar en 1 minuto.'],
  retryAfterSeconds: 60,
  offerReload: false,
  clearPassword: false,
};

afterEach(forgetRefusal);

describe('the refusal that the page keeps while the server asks to wait', () => {
  it('has nothing to wait for before a refusal, nor after one without a wait', () => {
    expect(waitAt(NOW)).toBeNull();
    holdRefusal({ ...TOO_MANY, retryAfterSeconds: null }, NOW);
    expect(waitAt(NOW)).toBeNull();
  });

  it('says how much is left, with its messages, until it is over', () => {
    holdRefusal(TOO_MANY, NOW);
    expect(waitAt(NOW + 20_000)).toEqual({
      seconds: 40,
      messages: ['Demasiados intentos.', 'Podés volver a intentar en 40 segundos.'],
    });
    expect(waitAt(NOW + 60_000)).toBeNull();
  });

  it('never waits longer than the server asked, even if the clock goes back', () => {
    holdRefusal(TOO_MANY, NOW);
    expect(waitAt(NOW - 7_200_000)?.seconds).toBe(60);
  });
});
