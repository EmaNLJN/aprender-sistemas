import type { FieldErrors } from '../../../shared/api/http';

export const MAX_EMAILS = 100;
export const NO_EMAILS = 'Indicá al menos un email para invitar.';
export const TOO_MANY_EMAILS = 'Se pueden invitar hasta 100 emails por pedido.';

const POSITIONED = /^emails\.(\d+)$/;

export function splitEmails(text: string): string[] {
  return text.split(/[\s,]+/).filter((email) => email !== '');
}

export function checkEmailCount(text: string): true | string {
  const count = splitEmails(text).length;
  if (count === 0) return NO_EMAILS;
  return count > MAX_EMAILS ? TOO_MANY_EMAILS : true;
}

export function isEmailsField(field: string): boolean {
  return field === 'emails' || POSITIONED.test(field);
}

export function emailMessages(fieldErrors: FieldErrors, sent: readonly string[]): string[] {
  const messages: string[] = [];
  for (const [field, fieldMessages] of Object.entries(fieldErrors)) {
    const position = POSITIONED.exec(field)?.[1];
    if (field === 'emails') messages.push(...fieldMessages);
    if (position === undefined) continue;
    const email = sent[Number(position)] ?? '';
    messages.push(...fieldMessages.map((message) => `${email}: ${message}`));
  }
  return messages;
}
