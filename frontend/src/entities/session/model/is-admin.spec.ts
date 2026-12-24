import { describe, expect, it } from 'vitest';
import { isAdmin } from './is-admin';
import type { PublishedUser } from './types';

const OLGA: PublishedUser = {
  id: 1,
  name: 'Olga Ruiz',
  email: 'olga@x.com',
  role: 'admin',
  privacyAccepted: true,
};

describe('isAdmin', () => {
  it('is true only for the admin role', () => {
    expect(isAdmin(OLGA)).toBe(true);
    expect(isAdmin({ ...OLGA, role: 'student' })).toBe(false);
  });

  it('is false without an account', () => {
    expect(isAdmin(null)).toBe(false);
  });
});
