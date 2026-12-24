import type { FieldErrors } from '../../../shared/api/http';

export const MAX_EMAILS = 100;
export const NO_EMAILS = 'Indicá al menos un email para invitar.';
export const TOO_MANY_EMAILS = 'Se pueden invitar hasta 100 emails por pedido.';

export const splitEmails: (text: string) => string[] = () => {
  throw new Error('not implemented');
};

export const checkEmailCount: (text: string) => true | string = () => {
  throw new Error('not implemented');
};

export const isEmailsField: (field: string) => boolean = () => {
  throw new Error('not implemented');
};

export const emailMessages: (
  fieldErrors: FieldErrors,
  sent: readonly string[],
) => string[] = () => {
  throw new Error('not implemented');
};
