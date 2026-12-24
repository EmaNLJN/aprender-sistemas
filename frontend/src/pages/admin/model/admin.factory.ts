import { Factory } from 'fishery';

export interface AdminUserBody {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'student';
  status: 'active' | 'disabled' | 'deleting';
  emailVerified: boolean;
  privacyVersion: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInvitationBody {
  id: number;
  email: string;
  role: 'admin' | 'student';
  delivery: 'link' | 'email';
  expiresAt: string;
  expired: boolean;
  sentAt: string | null;
  sendFailedAt: string | null;
  invitedBy: { id: number; name: string } | null;
  createdAt: string;
}

export interface PageBody<T> {
  data: T[];
  meta: { page: number; perPage: number; total: number; lastPage: number };
}

export const adminUserBodyFactory = Factory.define<AdminUserBody>(({ sequence }) => ({
  id: 100 + sequence,
  name: `Persona ${sequence}`,
  email: `persona${sequence}@x.com`,
  role: 'student',
  status: 'active',
  emailVerified: true,
  privacyVersion: '2026-10-dev',
  createdAt: '2026-10-05T12:00:00.000Z',
  updatedAt: '2026-10-05T12:00:00.000Z',
}));

export const adminInvitationBodyFactory = Factory.define<AdminInvitationBody>(({ sequence }) => ({
  id: 500 + sequence,
  email: `invitada${sequence}@x.com`,
  role: 'student',
  delivery: 'link',
  expiresAt: '2026-10-12T12:00:00.000Z',
  expired: false,
  sentAt: null,
  sendFailedAt: null,
  invitedBy: { id: 1, name: 'Olga Ruiz' },
  createdAt: '2026-10-05T12:00:00.000Z',
}));

export function pageBody<T>(data: T[], page = 1, lastPage = 1, total = data.length): PageBody<T> {
  return { data, meta: { page, perPage: 25, total, lastPage } };
}
