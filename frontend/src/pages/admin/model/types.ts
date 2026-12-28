import type { AccountRole } from '../../../entities/session';
import type { ApiFailure } from '../../../shared/api/http';

export type AdminSection = 'accounts' | 'invitations' | 'usage';
export type AccountStatus = 'active' | 'disabled' | 'deleting';
export type InviteResult =
  'created' | 'renewed' | 'user_exists' | 'invitation_pending' | 'rate_limited';
export type EntryResult = InviteResult | 'resent';
export type InvitationState = 'pending' | 'expired';
export type Delivery = 'link' | 'email';

export interface AdminUser {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly role: AccountRole;
  readonly status: AccountStatus;
  readonly emailVerified: boolean;
  readonly createdAt: string;
}

export interface AdminInvitation {
  readonly id: number;
  readonly email: string;
  readonly role: AccountRole;
  readonly delivery: Delivery;
  readonly expiresAt: string;
  readonly expired: boolean;
  readonly sentAt: string | null;
  readonly sendFailedAt: string | null;
  readonly invitedBy: string | null;
  readonly createdAt: string;
}

export interface PageMeta {
  readonly page: number;
  readonly lastPage: number;
  readonly total: number;
}

export interface ListPage<T> {
  readonly items: readonly T[];
  readonly meta: PageMeta;
}

export interface IssuedLink {
  readonly email: string;
  readonly url: string;
  readonly expiresAt: string;
}

export interface MailedInvitation {
  readonly email: string;
  readonly expiresAt: string;
}

export interface InviteEntry {
  readonly email: string;
  readonly result: EntryResult;
  readonly link: IssuedLink | null;
  readonly mailed?: MailedInvitation;
}

export interface Deletion {
  readonly status: AccountStatus;
  readonly message: string;
}

export interface UserQuery {
  readonly page: number;
  readonly q: string;
  readonly role: AccountRole | '';
  readonly status: AccountStatus | '';
}

export interface InvitationQuery {
  readonly page: number;
  readonly role: AccountRole | '';
  readonly state: InvitationState | '';
}

export type UserChange =
  { readonly status: 'active' | 'disabled' } | { readonly role: AccountRole };

export type AdminOutcome<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: ApiFailure };

export interface Confirmation {
  readonly body: readonly string[];
  readonly confirmLabel: string;
  readonly pendingLabel: string;
  readonly acknowledgement?: string;
}

export type DialogStart =
  | { readonly kind: 'confirm'; readonly title: string; readonly confirmation: Confirmation }
  | {
      readonly kind: 'send';
      readonly title: string;
      readonly pendingLabel: string;
      handBack(failure: ApiFailure): void;
    };

export type ActionResult =
  | { readonly kind: 'done' }
  | { readonly kind: 'links'; readonly entries: readonly InviteEntry[] }
  | { readonly kind: 'failed'; readonly failure: ApiFailure };

export type DialogEnd = 'done' | 'cancelled' | 'unchanged' | 'signed-out';
