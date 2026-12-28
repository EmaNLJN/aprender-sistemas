import { ADMIN } from './api-contract';

export interface AdminUserJson {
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

export interface AdminInvitationJson {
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

export interface PageJson<T> {
  data: T[];
  meta: { page: number; perPage: number; total: number; lastPage: number };
}

export const ADMIN_MESSAGES = {
  forbidden: 'No tenés permiso para hacer esto.',
  last_admin: 'Tiene que quedar al menos un admin activo.',
  password_confirmation_required: 'Confirmá tu contraseña para continuar.',
  too_many_requests: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
  unauthenticated: 'Iniciá sesión para continuar.',
  not_found: 'No existe lo que pedís.',
  mail_unavailable: 'El taller no puede mandar correos por ahora.',
} as const;

export const WITH_MAIL = { passwordReset: true, registration: false };

export const DELETION_MESSAGE =
  'Se está borrando la cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';

export function adminError(code: keyof typeof ADMIN_MESSAGES) {
  return { message: ADMIN_MESSAGES[code], code };
}

export function adminUser(
  fields: Pick<AdminUserJson, 'id' | 'name' | 'email'> & Partial<AdminUserJson>,
): AdminUserJson {
  return {
    role: 'student',
    status: 'active',
    emailVerified: true,
    privacyVersion: '2026-10-dev',
    createdAt: '2026-10-05T12:00:00.000Z',
    updatedAt: '2026-10-05T12:00:00.000Z',
    ...fields,
  };
}

export function invitation(
  fields: Pick<AdminInvitationJson, 'id' | 'email'> & Partial<AdminInvitationJson>,
): AdminInvitationJson {
  return {
    role: 'student',
    delivery: 'link',
    expiresAt: '2026-10-12T15:30:00.000Z',
    expired: false,
    sentAt: null,
    sendFailedAt: null,
    invitedBy: { id: ADMIN.id, name: ADMIN.name },
    createdAt: '2026-10-05T12:00:00.000Z',
    ...fields,
  };
}

export function pageOf<T>(data: T[], page = 1, lastPage = 1, total = data.length): PageJson<T> {
  return { data, meta: { page, perPage: 25, total, lastPage } };
}

export function linkFor(email: string): string {
  return `http://127.0.0.1/#invitacion=${email
    .replace(/[^a-z0-9]/g, '')
    .padEnd(43, 'x')
    .slice(0, 43)}`;
}

export const OWN_ROW = adminUser({
  id: ADMIN.id,
  name: ADMIN.name,
  email: ADMIN.email,
  role: 'admin',
});
export const ANA_ROW = adminUser({ id: 12, name: 'Ana Pérez', email: 'ana@x.com' });
export const BETO_ROW = adminUser({
  id: 13,
  name: 'Beto Gómez',
  email: 'beto@x.com',
  role: 'admin',
});
export const LEAVING_ROW = adminUser({
  id: 14,
  name: 'Carla Díaz',
  email: 'carla@x.com',
  status: 'deleting',
});
