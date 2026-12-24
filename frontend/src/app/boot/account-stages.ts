import { fetchSession, type SessionSnapshot } from '../../entities/session';
import { requestSignIn, type RequestSignIn } from '../../features/sign-in';
import { forgetContentCopy } from '../../shared/api/content';
import { apiClient } from '../account/api-client';
import { mountAccountRoot } from '../account/mount-account-root';
import { browserEnvironment, watchForSignOut } from '../progress-sync/app-progress-sync';
import { createTokenStage } from './access-tokens';
import { createAttemptBudget } from './attempt-budget';
import { createSessionGate, type SessionStage } from './session-gate';
import { createSessionView } from './session-view';
import { storeSessionSnapshot } from './store-session';

const ATTEMPT_BUDGET_MS = 20_000;
const LOADING_DELAY_MS = 400;

const fetchFromApi = (request: { readonly signal: AbortSignal }) =>
  fetchSession(apiClient, request);
const storeSession = (snapshot: SessionSnapshot): void => {
  storeSessionSnapshot(snapshot, () => browserEnvironment.localStorage(), watchForSignOut);
};

export const attemptBudget = createAttemptBudget({
  totalMs: ATTEMPT_BUDGET_MS,
  now: () => Date.now(),
});

export const tokenStage = createTokenStage({ location: window.location, history: window.history });

export const signInFromBoot: RequestSignIn = (options) => {
  mountAccountRoot();
  return requestSignIn(options);
};

export const sessionStage = createSessionGate({
  fetchSession: fetchFromApi,
  storeSession,
  takeAccessToken: () => tokenStage.take(),
  requestSignIn: signInFromBoot,
  forgetContentCopy,
  onReady: mountAccountRoot,
  view: createSessionView(),
  budget: attemptBudget,
  loadingDelayMs: LOADING_DELAY_MS,
});

export const readSessionForContent: SessionStage['readAgain'] = async (request) => {
  const read = await sessionStage.readAgain(request);
  if (read.kind === 'ready') mountAccountRoot();
  return read;
};
