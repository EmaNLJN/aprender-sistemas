import { describe, expect, it } from 'vitest';
import { sessionStore, type SessionSnapshot } from '../../entities/session';
import { createMemoryStorage } from '../../features/progress-sync';
import { storeSessionSnapshot } from './store-session';

const snapshot = (user: unknown) => ({ user }) as SessionSnapshot;

function browserWith(remembered: string) {
  const local = createMemoryStorage();
  local.setItem('taller-v2-cuenta', remembered);
  return local;
}

describe('storeSessionSnapshot', () => {
  it('publishes the session and forgets the account that the server no longer knows here', () => {
    const local = browserWith('41');

    storeSessionSnapshot(snapshot(null), local);

    expect(sessionStore.getState().status).toBe('signed-out');
    expect(local.getItem('taller-v2-cuenta')).toBeNull();
  });

  it('keeps the remembered account while there is a session', () => {
    const local = browserWith('41');

    storeSessionSnapshot(snapshot({ id: 41 }), local);

    expect(local.getItem('taller-v2-cuenta')).toBe('41');
  });
});
