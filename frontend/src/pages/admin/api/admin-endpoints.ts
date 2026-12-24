import type { AccountRole } from '../../../entities/session';
import type { ApiClient } from '../../../shared/api/http';
import type {
  AdminInvitation,
  AdminOutcome,
  AdminUser,
  Deletion,
  InvitationQuery,
  InviteEntry,
  IssuedLink,
  ListPage,
  UserChange,
  UserQuery,
} from '../model/types';

export const listUsers: (
  client: ApiClient,
  query: UserQuery,
  signal: AbortSignal,
) => Promise<AdminOutcome<ListPage<AdminUser>>> = () => {
  throw new Error('not implemented');
};

export const changeUser: (
  client: ApiClient,
  adminId: number,
  userId: number,
  change: UserChange,
) => Promise<AdminOutcome<AdminUser>> = () => {
  throw new Error('not implemented');
};

export const deleteUser: (
  client: ApiClient,
  adminId: number,
  userId: number,
) => Promise<AdminOutcome<Deletion>> = () => {
  throw new Error('not implemented');
};

export const listInvitations: (
  client: ApiClient,
  query: InvitationQuery,
  signal: AbortSignal,
) => Promise<AdminOutcome<ListPage<AdminInvitation>>> = () => {
  throw new Error('not implemented');
};

export const invite: (
  client: ApiClient,
  adminId: number,
  emails: readonly string[],
  role: AccountRole,
) => Promise<AdminOutcome<readonly InviteEntry[]>> = () => {
  throw new Error('not implemented');
};

export const resendInvitation: (
  client: ApiClient,
  adminId: number,
  invitationId: number,
) => Promise<AdminOutcome<IssuedLink>> = () => {
  throw new Error('not implemented');
};

export const revokeInvitation: (
  client: ApiClient,
  adminId: number,
  invitationId: number,
) => Promise<AdminOutcome<true>> = () => {
  throw new Error('not implemented');
};

export const confirmPassword: (
  client: ApiClient,
  adminId: number,
  password: string,
) => Promise<AdminOutcome<true>> = () => {
  throw new Error('not implemented');
};
