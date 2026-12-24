import type { PublishedUser } from './types';

export const isAdmin: (user: PublishedUser | null) => boolean = () => {
  throw new Error('not implemented');
};
