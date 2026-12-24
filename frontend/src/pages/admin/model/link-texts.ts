import type { ApiFailure } from '../../../shared/api/http';
import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import type { EntryResult, InviteEntry, IssuedLink } from './types';

export const RESULT_TITLE = 'Resultado';
export const LINKS_WARNING =
  'Copiá los enlaces ahora: no se vuelven a mostrar. Si perdés uno, generá otro con «Reenviar»; el anterior deja de valer.';

export const MAYBE_INVITED =
  'Puede que las invitaciones se hayan creado igual: mirá la lista antes de volver a mandarlas.';

export function mayHaveInvited(failure: ApiFailure): boolean {
  if (failure.kind === 'network' || failure.kind === 'unexpected') return true;
  return failure.kind === 'response' && failure.status >= 500;
}

const RESULT_TEXTS: Readonly<Record<EntryResult, string>> = {
  created: 'Invitación creada.',
  renewed: 'Tenía una invitación vencida: la renovamos.',
  resent: 'Enlace nuevo.',
  user_exists: 'Ya tiene una cuenta.',
  invitation_pending:
    'Ya tiene una invitación vigente. Si perdió el enlace, generá otro con «Reenviar».',
};

export function entryText({ result, link }: InviteEntry): string {
  const text = RESULT_TEXTS[result];
  return link === null ? text : `${text} Vence el ${formatLocalDateTime(link.expiresAt)}.`;
}

export function linksOf(entries: readonly InviteEntry[]): IssuedLink[] {
  return entries.flatMap(({ link }) => (link === null ? [] : [link]));
}

export function copyAllText(links: readonly IssuedLink[]): string {
  return links.map(({ email, url }) => `${email}\t${url}`).join('\n');
}
