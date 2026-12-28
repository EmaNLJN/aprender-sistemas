import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { EntryResult, InviteEntry, IssuedLink } from './types';

export const RESULT_TITLE = 'Resultado';
export function linksWarning(mailAvailable: boolean): string {
  const button = mailAvailable ? 'Pasar a enlace' : 'Reenviar';
  return `Copiá los enlaces ahora: no se vuelven a mostrar. Si perdés uno, generá otro con «${button}»; el anterior deja de valer.`;
}

export const MAYBE_INVITED =
  'Puede que las invitaciones se hayan creado igual: mirá la lista antes de volver a mandarlas.';

const PENDING_WITH_MAIL =
  'Ya tiene una invitación vigente. Si la perdió, reenviala por correo o pasala a enlace.';

const RESULT_TEXTS: Readonly<Record<EntryResult, string>> = {
  created: 'Invitación creada.',
  renewed: 'Tenía una invitación vencida: la renovamos.',
  resent: 'Enlace nuevo.',
  user_exists: 'Ya tiene una cuenta.',
  invitation_pending:
    'Ya tiene una invitación vigente. Si perdió el enlace, generá otro con «Reenviar».',
  rate_limited:
    'No salió: llegaste al tope de 300 correos en 24 horas. Probá más tarde o usá un enlace.',
};

const MAILED = 'Le llega por correo.';

export function entryText({ result, link, mailed }: InviteEntry, mailAvailable = false): string {
  if (mailAvailable && result === 'invitation_pending') return PENDING_WITH_MAIL;
  const text = RESULT_TEXTS[result];
  if (link !== null) return `${text} Vence el ${formatLocalDateTime(link.expiresAt)}.`;
  if (mailed === undefined) return text;
  return `${text} ${MAILED} Vence el ${formatLocalDateTime(mailed.expiresAt)}.`;
}

export function linksOf(entries: readonly InviteEntry[]): IssuedLink[] {
  return entries.flatMap(({ link }) => (link === null ? [] : [link]));
}

export function copyAllText(links: readonly IssuedLink[]): string {
  return links.map(({ email, url }) => `${email}\t${url}`).join('\n');
}
