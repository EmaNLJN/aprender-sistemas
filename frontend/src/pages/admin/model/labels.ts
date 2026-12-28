import type { AccountRole } from '../../../entities/session';
import type { AccountStatus, InvitationState } from './types';

export const ROLE_LABELS: Readonly<Record<AccountRole, string>> = {
  admin: 'Admin',
  student: 'Alumno',
};

export const STATUS_LABELS: Readonly<Record<AccountStatus, string>> = {
  active: 'Activa',
  disabled: 'Deshabilitada',
  deleting: 'Borrándose',
};

export const ROLE_FILTER = [
  { value: '', label: 'Todos' },
  { value: 'admin', label: 'Admin' },
  { value: 'student', label: 'Alumno' },
] as const satisfies readonly { readonly value: AccountRole | ''; readonly label: string }[];

export const STATUS_FILTER = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Activa' },
  { value: 'disabled', label: 'Deshabilitada' },
  { value: 'deleting', label: 'Borrándose' },
] as const satisfies readonly { readonly value: AccountStatus | ''; readonly label: string }[];

export const STATE_FILTER = [
  { value: '', label: 'Todas' },
  { value: 'pending', label: 'Vigentes' },
  { value: 'expired', label: 'Vencidas' },
] as const satisfies readonly { readonly value: InvitationState | ''; readonly label: string }[];

export const SEARCH_TOO_LONG = 'La búsqueda puede tener hasta 80 caracteres.';
