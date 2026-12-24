import { describe, expect, it, vi } from 'vitest';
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

    const watch = vi.fn();

    storeSessionSnapshot(snapshot(null), () => local, watch);

    expect(watch).not.toHaveBeenCalled();

    expect(sessionStore.getState().status).toBe('signed-out');
    expect(local.getItem('taller-v2-cuenta')).toBeNull();
  });

  it('does not even open the storage while there is a session', () => {
    const open = vi.fn(() => browserWith('41'));

    const watch = vi.fn();

    storeSessionSnapshot(snapshot({ id: 41 }), open, watch);

    // Before the content and the space: a sign-out in another tab may arrive meanwhile.
    expect(watch).toHaveBeenCalledWith(41);

    expect(open).not.toHaveBeenCalled();
  });
});
