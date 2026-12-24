import {
  reauthenticate,
  requestSignIn,
  type ReauthenticationOutcome,
} from '../../../features/sign-in';
import type { ApiFailure } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import { reactionTo } from '../model/react-to-failure';

export function signInAgain(ownId: number): Promise<ReauthenticationOutcome> {
  return reauthenticate(ownId, { requestSignIn, reloadDocument });
}

export function recoverSession(failure: ApiFailure, ownId: number): boolean {
  const reaction = reactionTo(failure, '');
  if (reaction.kind === 'reload') reloadDocument();
  if (reaction.kind === 'sign-in') void signInAgain(ownId);
  return reaction.kind !== 'show';
}
