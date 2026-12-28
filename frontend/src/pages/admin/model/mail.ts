import type { SessionSnapshot } from '../../../entities/session';
import type { AdminInvitation, Delivery } from './types';

export const NO_MAIL_YET =
  'El taller todavía no manda correos: copiá cada enlace y entregáselo a su persona.';
export const RECOVERY_BY_CONSOLE =
  'Para recuperar el acceso de alguien, generá el enlace con la consola del taller (taller:password-reset-link).';
export const NOT_SENT = 'No salió: reenviala o pasala a enlace.';
export const ON_ITS_WAY = 'Por correo, en camino. Si no sale en 24 horas, lo vas a ver acá.';

export const DELIVERY_OPTIONS = [
  { value: 'email', label: 'Por correo' },
  { value: 'link', label: 'Enlace para copiar' },
] as const satisfies readonly { readonly value: Delivery; readonly label: string }[];

export const selectMailAvailable: (state: SessionSnapshot) => boolean = () => {
  throw new Error('not implemented');
};

export const mailStatusText: (
  invitation: Pick<AdminInvitation, 'delivery' | 'sentAt' | 'sendFailedAt'>,
) => string | null = () => {
  throw new Error('not implemented');
};

export const resentByEmailNotice: (email: string) => string = () => {
  throw new Error('not implemented');
};
