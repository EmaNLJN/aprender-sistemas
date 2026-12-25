import { fetchSession, type SessionSnapshot } from '../../entities/session';
import { requestSignIn } from '../../features/sign-in';
import { forgetContentCopy } from '../../shared/api/content';
import { reloadDocument } from '../../shared/lib/reload-document';
import { apiClient } from '../account/api-client';
import { browserEnvironment, watchForSignOut } from '../progress-sync/app-progress-sync';
import { createTokenStage } from './access-tokens';
import { createAttemptBudget } from './attempt-budget';
import { sessionView } from './boot-screens';
import { createSessionGate } from './session-gate';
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

export const tokenStage = createTokenStage({
  location: window.location,
  history: window.history,
  listen: (onHashChange) => window.addEventListener('hashchange', onHashChange),
  reloadDocument,
});

export const sessionStage = createSessionGate({
  fetchSession: fetchFromApi,
  storeSession,
  takeAccessToken: () => tokenStage.take(),
  requestSignIn,
  forgetContentCopy,
  view: sessionView,
  budget: attemptBudget,
  loadingDelayMs: LOADING_DELAY_MS,
});
