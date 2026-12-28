import type { AccountRole } from '../../../entities/session';
import type { ApiClient, ApiResult } from '../../../shared/api/http';
import { isPlainObject } from '../../../shared/lib/is-plain-object';
import {
  parseAdminInvitation,
  parseAdminUser,
  parseDeletion,
  parseInviteEntries,
  parseIssuedLink,
  parseMailedInvitation,
  parsePage,
} from '../model/parse-admin';
import { MAYBE_SENT, unconfirmedIfLost } from '../model/react-to-failure';
import type {
  AdminInvitation,
  AdminOutcome,
  AdminUser,
  Deletion,
  Delivery,
  InvitationQuery,
  InviteEntry,
  IssuedLink,
  ListPage,
  MailedInvitation,
  UserChange,
  UserQuery,
} from '../model/types';

const PER_PAGE = 25;

export function decode<T>(result: ApiResult, parse: (body: unknown) => T | null): AdminOutcome<T> {
  if (!result.ok) return result;
  const value = parse(result.body);
  if (value === null) return { ok: false, failure: { kind: 'unexpected', status: result.status } };
  return { ok: true, value };
}

function dataOf<T>(parse: (value: unknown) => T | null): (body: unknown) => T | null {
  return (body) => (isPlainObject(body) ? parse(body.data) : null);
}

function decodeChange<T>(
  result: ApiResult,
  parse: (body: unknown) => T | null,
  doubt?: string,
): AdminOutcome<T> {
  const outcome = decode(result, parse);
  return outcome.ok ? outcome : { ok: false, failure: unconfirmedIfLost(outcome.failure, doubt) };
}

function accepted(): true {
  return true;
}

function queryString(params: Readonly<Record<string, string | number>>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== '') query.set(key, String(value));
  }
  return query.toString();
}

export async function listUsers(
  client: ApiClient,
  query: UserQuery,
  signal: AbortSignal,
): Promise<AdminOutcome<ListPage<AdminUser>>> {
  const params = queryString({
    page: query.page,
    perPage: PER_PAGE,
    q: query.q.trim(),
    role: query.role,
    status: query.status,
  });
  const result = await client.get(`/api/admin/users?${params}`, { signal });
  return decode(result, (body) => parsePage(body, parseAdminUser));
}

export async function changeUser(
  client: ApiClient,
  adminId: number,
  userId: number,
  change: UserChange,
): Promise<AdminOutcome<AdminUser>> {
  const result = await client.send('PATCH', `/api/admin/users/${userId}`, change, {
    asUser: adminId,
  });
  return decodeChange(result, dataOf(parseAdminUser));
}

export async function deleteUser(
  client: ApiClient,
  adminId: number,
  userId: number,
): Promise<AdminOutcome<Deletion>> {
  const result = await client.send('DELETE', `/api/admin/users/${userId}`, undefined, {
    asUser: adminId,
  });
  return decodeChange(result, parseDeletion);
}

export async function listInvitations(
  client: ApiClient,
  query: InvitationQuery,
  signal: AbortSignal,
): Promise<AdminOutcome<ListPage<AdminInvitation>>> {
  const params = queryString({
    page: query.page,
    perPage: PER_PAGE,
    role: query.role,
    state: query.state,
  });
  const result = await client.get(`/api/admin/invitations?${params}`, { signal });
  return decode(result, (body) => parsePage(body, parseAdminInvitation));
}

export async function invite(
  client: ApiClient,
  adminId: number,
  emails: readonly string[],
  role: AccountRole,
  delivery: Delivery = 'link',
): Promise<AdminOutcome<readonly InviteEntry[]>> {
  const body = { emails, role, delivery };
  const result = await client.send('POST', '/api/admin/invitations', body, { asUser: adminId });
  return decode(result, parseInviteEntries);
}

export async function resendInvitation(
  client: ApiClient,
  adminId: number,
  invitationId: number,
): Promise<AdminOutcome<IssuedLink>> {
  const path = `/api/admin/invitations/${invitationId}/resend`;
  const result = await client.send('POST', path, { delivery: 'link' }, { asUser: adminId });
  return decodeChange(result, dataOf(parseIssuedLink));
}

export async function resendByEmail(
  client: ApiClient,
  adminId: number,
  invitationId: number,
): Promise<AdminOutcome<MailedInvitation>> {
  const path = `/api/admin/invitations/${invitationId}/resend`;
  const result = await client.send('POST', path, { delivery: 'email' }, { asUser: adminId });
  return decodeChange(result, dataOf(parseMailedInvitation));
}

export async function sendPasswordReset(
  client: ApiClient,
  adminId: number,
  userId: number,
): Promise<AdminOutcome<true>> {
  const path = `/api/admin/users/${userId}/password-reset`;
  const result = await client.send('POST', path, undefined, { asUser: adminId });
  return decodeChange(result, accepted, MAYBE_SENT);
}

export async function revokeInvitation(
  client: ApiClient,
  adminId: number,
  invitationId: number,
): Promise<AdminOutcome<true>> {
  const path = `/api/admin/invitations/${invitationId}`;
  const result = await client.send('DELETE', path, undefined, { asUser: adminId });
  return decodeChange(result, accepted);
}
