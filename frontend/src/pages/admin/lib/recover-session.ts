import {
  reauthenticate,
  requestSignIn,
  type ReauthenticationOutcome,
} from '../../../features/sign-in';
import type { ApiFailure } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import { reactionTo } from '../model/react-to-failure';

export function signInAgain(
  ownId: number,
  leaveForOtherAccount: () => void,
): Promise<ReauthenticationOutcome> {
  return reauthenticate(ownId, { requestSignIn, leaveForOtherAccount });
}

export function recoverSession(
  failure: ApiFailure,
  ownId: number,
  onSignedInAgain: () => void,
  leaveForOtherAccount: () => void,
): boolean {
  const reaction = reactionTo(failure, '');
  if (reaction.kind === 'reload') reloadDocument();
  if (reaction.kind === 'sign-in') {
    void signInAgain(ownId, leaveForOtherAccount).then((outcome) => {
      if (outcome === 'same-account') onSignedInAgain();
    });
  }
  return reaction.kind !== 'show';
}
