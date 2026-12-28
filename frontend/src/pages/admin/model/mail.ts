import type { SessionSnapshot } from '../../../entities/session';
import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { AdminInvitation, Delivery } from './types';

export const NO_MAIL_YET =
  'El taller todavía no manda correos: copiá cada enlace y entregáselo a su persona.';
export const RECOVERY_BY_CONSOLE =
  'Para recuperar el acceso de alguien, generá el enlace con la consola del taller (taller:password-reset-link).';
export const NOT_SENT = 'No salió: reenviala o pasala a enlace.';
export const NOT_SENT_WITHOUT_MAIL = 'No salió: generá un enlace con «Reenviar».';
export const ON_ITS_WAY = 'Por correo, en camino. Si no sale en 24 horas, lo vas a ver acá.';

export const DELIVERY_OPTIONS = [
  { value: 'email', label: 'Por correo' },
  { value: 'link', label: 'Enlace para copiar' },
] as const satisfies readonly { readonly value: Delivery; readonly label: string }[];

export function selectMailAvailable(state: SessionSnapshot): boolean {
  return state.features.passwordReset;
}

export function mailStatusText(
  { delivery, sentAt, sendFailedAt }: Pick<AdminInvitation, 'delivery' | 'sentAt' | 'sendFailedAt'>,
  mailAvailable: boolean,
): string | null {
  if (delivery === 'link') return null;
  if (sendFailedAt !== null) return mailAvailable ? NOT_SENT : NOT_SENT_WITHOUT_MAIL;
  if (sentAt !== null) return `Entregada al proveedor el ${formatLocalDateTime(sentAt)}.`;
  return ON_ITS_WAY;
}

export function resentByEmailNotice(email: string): string {
  return `Reenviamos la invitación de ${email}. Le llega por correo.`;
}
