import type { ApiFailure } from '../../../shared/api/http';
import type { FailureDescription } from '../../../shared/ui/form';

export const FORBIDDEN_HINT = 'Puede que tu cuenta ya no tenga el rol de admin. Recargá la página.';
export const ACCOUNT_GONE = 'Esa cuenta ya no existe.';
export const INVITATION_GONE =
  'Esa invitación ya no existe: puede que la hayan aceptado o revocado.';
export const UNCHANGED = 'No se hizo ningún cambio.';

export type FailureReaction =
  | { readonly kind: 'sign-in' }
  | { readonly kind: 'reload' }
  | { readonly kind: 'show'; readonly description: FailureDescription };

export const needsPassword: (failure: ApiFailure) => boolean = () => {
  throw new Error('not implemented');
};

export const staleList: (failure: ApiFailure) => boolean = () => {
  throw new Error('not implemented');
};

export const reactionTo: (
  failure: ApiFailure,
  notFoundMessage: string,
  visibleFields?: readonly string[],
) => FailureReaction = () => {
  throw new Error('not implemented');
};
