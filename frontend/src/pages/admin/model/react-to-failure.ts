import type { ApiFailure } from '../../../shared/api/http';
import { describeFailure, type FailureDescription } from '../../../shared/ui/form';

export const FORBIDDEN_HINT = 'Puede que tu cuenta ya no tenga el rol de admin. Recargá la página.';
export const ACCOUNT_GONE = 'Esa cuenta ya no existe.';
export const INVITATION_GONE =
  'Esa invitación ya no existe: puede que la hayan aceptado o revocado.';
export const UNCHANGED = 'No se hizo ningún cambio.';

export type FailureReaction =
  | { readonly kind: 'sign-in' }
  | { readonly kind: 'reload' }
  | { readonly kind: 'show'; readonly description: FailureDescription };

const NOT_FOUND = 404;
const UNPROCESSABLE = 422;
const PASSWORD_REQUIRED = 423;

export function needsPassword(failure: ApiFailure): boolean {
  return failure.kind === 'response' && failure.status === PASSWORD_REQUIRED;
}

export function staleList(failure: ApiFailure): boolean {
  if (failure.kind !== 'response') return false;
  return (
    failure.status === NOT_FOUND ||
    failure.status === UNPROCESSABLE ||
    failure.code === 'last_admin'
  );
}

export function reactionTo(
  failure: ApiFailure,
  notFoundMessage: string,
  visibleFields: readonly string[] = [],
): FailureReaction {
  const description = describeFailure(failure, visibleFields);
  if (description.signedOut) return { kind: 'sign-in' };
  if (failure.kind !== 'response') return { kind: 'show', description };
  if (failure.code === 'account_disabled') return { kind: 'reload' };
  if (failure.status === NOT_FOUND) {
    return { kind: 'show', description: { ...description, generalMessages: [notFoundMessage] } };
  }
  if (failure.code === 'forbidden') {
    const generalMessages = [failure.message, FORBIDDEN_HINT];
    return { kind: 'show', description: { ...description, generalMessages, offerReload: true } };
  }
  return { kind: 'show', description };
}
