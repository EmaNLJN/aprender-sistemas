import type {
  AdminInvitation,
  AdminUser,
  Deletion,
  InviteEntry,
  IssuedLink,
  ListPage,
} from './types';

export const parseAdminUser: (value: unknown) => AdminUser | null = () => {
  throw new Error('not implemented');
};

export const parseAdminInvitation: (value: unknown) => AdminInvitation | null = () => {
  throw new Error('not implemented');
};

export const parsePage: <T>(
  body: unknown,
  parseItem: (value: unknown) => T | null,
) => ListPage<T> | null = () => {
  throw new Error('not implemented');
};

export const parseIssuedLink: (value: unknown) => IssuedLink | null = () => {
  throw new Error('not implemented');
};

export const parseInviteEntries: (body: unknown) => readonly InviteEntry[] | null = () => {
  throw new Error('not implemented');
};

export const parseDeletion: (body: unknown) => Deletion | null = () => {
  throw new Error('not implemented');
};
