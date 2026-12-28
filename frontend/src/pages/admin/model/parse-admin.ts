import { isPlainObject } from '../../../shared/lib/is-plain-object';
import type {
  AccountStatus,
  AdminInvitation,
  AdminUser,
  Deletion,
  InviteEntry,
  InviteResult,
  IssuedLink,
  ListPage,
  MailedInvitation,
} from './types';

const ROLES = ['admin', 'student'] as const;
const STATUSES: readonly AccountStatus[] = ['active', 'disabled', 'deleting'];
const RESULTS: readonly InviteResult[] = [
  'created',
  'renewed',
  'user_exists',
  'invitation_pending',
];

function oneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

function inviterName(value: unknown): string | null | undefined {
  if (value === null) return null;
  return isPlainObject(value) && typeof value.name === 'string' ? value.name : undefined;
}

export function parseAdminUser(value: unknown): AdminUser | null {
  if (!isPlainObject(value)) return null;
  const { id, name, email, role, status, emailVerified, createdAt } = value;
  if (typeof id !== 'number' || typeof name !== 'string' || typeof email !== 'string') return null;
  if (!oneOf(ROLES, role) || !oneOf(STATUSES, status)) return null;
  if (typeof emailVerified !== 'boolean' || typeof createdAt !== 'string') return null;
  return { id, name, email, role, status, emailVerified, createdAt };
}

export function parseAdminInvitation(value: unknown): AdminInvitation | null {
  if (!isPlainObject(value)) return null;
  const { id, email, role, expiresAt, expired, createdAt } = value;
  const invitedBy = inviterName(value.invitedBy);
  if (typeof id !== 'number' || typeof email !== 'string' || !oneOf(ROLES, role)) return null;
  if (
    typeof expiresAt !== 'string' ||
    typeof expired !== 'boolean' ||
    typeof createdAt !== 'string'
  )
    return null;
  if (invitedBy === undefined) return null;
  return { id, email, role, expiresAt, expired, invitedBy, createdAt };
}

export function parsePage<T>(
  body: unknown,
  parseItem: (value: unknown) => T | null,
): ListPage<T> | null {
  if (!isPlainObject(body) || !Array.isArray(body.data) || !isPlainObject(body.meta)) return null;
  const { page, lastPage, total } = body.meta;
  if (typeof page !== 'number' || typeof lastPage !== 'number' || typeof total !== 'number')
    return null;
  const items: T[] = [];
  for (const entry of body.data) {
    const item = parseItem(entry);
    if (item === null) return null;
    items.push(item);
  }
  return { items, meta: { page, lastPage, total } };
}

export function parseIssuedLink(value: unknown): IssuedLink | null {
  if (!isPlainObject(value)) return null;
  const { email, url, expiresAt } = value;
  if (typeof email !== 'string' || typeof url !== 'string' || typeof expiresAt !== 'string')
    return null;
  return { email, url, expiresAt };
}

function parseInviteEntry(value: unknown): InviteEntry | null {
  if (!isPlainObject(value) || typeof value.email !== 'string' || !oneOf(RESULTS, value.result))
    return null;
  return { email: value.email, result: value.result, link: parseIssuedLink(value) };
}

export function parseInviteEntries(body: unknown): readonly InviteEntry[] | null {
  if (!isPlainObject(body) || !Array.isArray(body.data)) return null;
  const entries = body.data.map(parseInviteEntry);
  return entries.every((entry) => entry !== null) ? entries : null;
}

export function parseDeletion(body: unknown): Deletion | null {
  if (!isPlainObject(body) || !isPlainObject(body.data) || typeof body.message !== 'string')
    return null;
  const { status } = body.data;
  return oneOf(STATUSES, status) ? { status, message: body.message } : null;
}

export const parseMailedInvitation: (value: unknown) => MailedInvitation | null = () => {
  throw new Error('not implemented');
};
