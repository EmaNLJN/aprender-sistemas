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

// The wait of the stage, shown when it lasts. A timer of a wait that already stopped does nothing
// when it fires: the harness of boot-check runs every queued timer on flush() and never cancels one.
function createLoadingWait({ view, loadingDelayMs }: SessionGateOptions) {
  let current = 0;
  return {
    start(): void {
      current += 1;
      const started = current;
      setTimeout(() => {
        if (started === current) view.showLoading();
      }, loadingDelayMs);
    },
    stop(): void {
      current += 1;
      view.clear();
    },
  };
}

export function createSessionGate(options: SessionGateOptions): SessionStage {
  let token: AccessToken | null = null;
  let read: SessionRead | null = null;
  const requestSignInSpendingToken: RequestSignIn = (request) => {
    token = null;
    return options.requestSignIn(request);
  };
  const shared = {
    fetchSession: options.fetchSession,
    storeSession: options.storeSession,
    requestSignIn: requestSignInSpendingToken,
    forgetContentCopy: options.forgetContentCopy,
    budget: options.budget,
  };
  const loading = createLoadingWait(options);
  const readAtBoot = createSessionReader({
    ...shared,
    requestSignIn: async (request) => {
      loading.stop();
      try {
        return await requestSignInSpendingToken(request);
      } finally {
        loading.start();
      }
    },
  });
  const readLater = createSessionReader(shared);
  return {
    name: 'sessionStage',
    async run() {
      token = options.takeAccessToken();
      options.budget.begin();
      const controller = new AbortController();
      const stopCap = options.budget.onExpired(() => controller.abort());
      loading.start();
      try {
        read = await readAtBoot({ signal: controller.signal, token });
      } finally {
        stopCap();
        loading.stop();
      }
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
