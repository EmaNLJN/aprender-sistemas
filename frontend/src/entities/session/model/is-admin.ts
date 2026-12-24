import type { PublishedUser } from './types';

export function isAdmin(user: PublishedUser | null): boolean {
  return user?.role === 'admin';
}
