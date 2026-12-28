import { mayHaveHappened, type ApiFailure } from '../../../shared/api/http';
import { describeFailure, type FailureDescription } from '../../../shared/ui/form';

export const FORBIDDEN_HINT = 'Puede que tu cuenta ya no tenga el rol de admin. Recargá la página.';
export const ACCOUNT_GONE = 'Esa cuenta ya no existe.';
export const INVITATION_GONE =
  'Esa invitación ya no existe: puede que la hayan aceptado o revocado.';
export const UNCHANGED = 'No se hizo ningún cambio.';
export const USE_A_LINK = 'Usá un enlace para copiar.';
export const MAYBE_DONE =
  'Puede que se haya hecho igual: volvimos a pedir la lista para que veas cómo quedó.';

export const MAYBE_SENT =
  'Puede que el enlace haya salido igual. Si mandás otro, el anterior deja de valer.';

export type FailureReaction =
  | { readonly kind: 'sign-in' }
  | { readonly kind: 'reload' }
  | { readonly kind: 'show'; readonly description: FailureDescription };

const NOT_FOUND = 404;
const UNPROCESSABLE = 422;
const PASSWORD_REQUIRED = 423;

export function unconfirmedIfLost(failure: ApiFailure, doubt?: string): ApiFailure {
  if (!mayHaveHappened(failure)) return failure;
  return Object.assign({}, failure, { unconfirmed: true, doubt });
}

function doubtOf(failure: ApiFailure): string | null {
  if (!('unconfirmed' in failure)) return null;
  return 'doubt' in failure && typeof failure.doubt === 'string' ? failure.doubt : MAYBE_DONE;
}

export function needsPassword(failure: ApiFailure): boolean {
  return failure.kind === 'response' && failure.status === PASSWORD_REQUIRED;
}

export function staleList(failure: ApiFailure): boolean {
  if (mayHaveHappened(failure)) return true;
  if (failure.kind !== 'response') return false;
  return (
    failure.status === NOT_FOUND ||
    failure.status === UNPROCESSABLE ||
    failure.code === 'last_admin'
  );
}

function reactionToAnswer(
  failure: ApiFailure,
  notFoundMessage: string,
  visibleFields: readonly string[],
  withoutMail: string,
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
  if (failure.code === 'mail_unavailable') {
    const generalMessages = [failure.message, withoutMail];
    return { kind: 'show', description: { ...description, generalMessages } };
  }
  return { kind: 'show', description };
}

export function reactionTo(
  failure: ApiFailure,
  notFoundMessage: string,
  visibleFields: readonly string[] = [],
  withoutMail: string = USE_A_LINK,
): FailureReaction {
  const reaction = reactionToAnswer(failure, notFoundMessage, visibleFields, withoutMail);
  const doubt = doubtOf(failure);
  if (reaction.kind !== 'show' || doubt === null) return reaction;
  const generalMessages = [...reaction.description.generalMessages, doubt];
  return { kind: 'show', description: { ...reaction.description, generalMessages } };
}
