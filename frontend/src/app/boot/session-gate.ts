import type { SessionOutcome, SessionSnapshot } from '../../entities/session';
import type { AccessToken, RequestSignIn } from '../../features/sign-in';
import type { SessionRead } from '../../shared/api/content';
import type { AttemptBudget } from './attempt-budget';
import type { BootStage } from './run-boot';
import { createSessionReader } from './session-reader';
import type { SessionView } from './session-view';

export interface SessionGateOptions {
  readonly fetchSession: (request: { readonly signal: AbortSignal }) => Promise<SessionOutcome>;
  readonly storeSession: (snapshot: SessionSnapshot) => void;
  readonly takeAccessToken: () => AccessToken | null;
  readonly requestSignIn: RequestSignIn;
  readonly forgetContentCopy: () => Promise<void>;
  readonly onReady: () => void;
  readonly view: SessionView;
  readonly budget: AttemptBudget;
  readonly loadingDelayMs: number;
}

export interface SessionStage extends BootStage {
  takeRead(): SessionRead | null;
  readAgain(request: { readonly signal: AbortSignal }): Promise<SessionRead>;
}

// One request. Its timer does nothing once it has settled: the harness of boot-check runs every
// queued timer on flush() and never cancels one.
async function fetchShowingLoading(
  options: SessionGateOptions,
  request: { readonly signal: AbortSignal },
): Promise<SessionOutcome> {
  let settled = false;
  const loadingTimer = setTimeout(() => {
    if (!settled) options.view.showLoading();
  }, options.loadingDelayMs);
  try {
    return await options.fetchSession(request);
  } finally {
    settled = true;
    clearTimeout(loadingTimer);
  }
}

export function createSessionGate(options: SessionGateOptions): SessionStage {
  let token: AccessToken | null = null;
  let read: SessionRead | null = null;
  const requestSignInSpendingToken: RequestSignIn = (request) => {
    token = null;
    return options.requestSignIn(request);
  };
  const shared = {
    storeSession: options.storeSession,
    requestSignIn: requestSignInSpendingToken,
    forgetContentCopy: options.forgetContentCopy,
    budget: options.budget,
  };
  const readAtBoot = createSessionReader({
    ...shared,
    fetchSession: (request) => fetchShowingLoading(options, request),
    requestSignIn: (request) => {
      options.view.clear();
      return requestSignInSpendingToken(request);
    },
  });
  const readLater = createSessionReader({ ...shared, fetchSession: options.fetchSession });
  return {
    name: 'sessionStage',
    async run() {
      token = options.takeAccessToken();
      options.budget.begin();
      const controller = new AbortController();
      const stopCap = options.budget.onExpired(() => controller.abort());
      try {
        read = await readAtBoot({ signal: controller.signal, token });
      } finally {
        stopCap();
      }
      options.view.clear();
      if (read.kind === 'ready') options.onReady();
    },
    takeRead() {
      const taken = read;
      read = null;
      return taken;
    },
    readAgain({ signal }) {
      return readLater({ signal, token });
    },
  };
}
