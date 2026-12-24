import type { ReauthenticationOutcome } from '../../../features/sign-in';
import type { ApiFailure } from '../../../shared/api/http';

export const signInAgain: (ownId: number) => Promise<ReauthenticationOutcome> = () => {
  throw new Error('not implemented');
};

export const recoverSession: (failure: ApiFailure, ownId: number) => boolean = () => {
  throw new Error('not implemented');
};
