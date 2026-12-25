import { sessionStore } from '../../entities/session';
import { createApiRunsTransport } from '../../features/run-exercise';
import { reauthenticate, requestSignIn } from '../../features/sign-in/requests';
import { contentCopies, createHarnessHolder } from '../../shared/api/content';
import { wait } from '../../shared/lib/wait';
import { apiClient } from '../account/api-client';
import { takeOtherAccountExit } from '../account/other-account-exit-slot';

function askToSignIn(accountId: number): void {
  void reauthenticate(accountId, { requestSignIn, leaveForOtherAccount: takeOtherAccountExit });
}

export const labTransport = createApiRunsTransport({
  client: apiClient,
  currentAccount: () => sessionStore.getState().user?.id ?? null,
  askToSignIn,
  newRunId: () => crypto.randomUUID(),
  clock: {
    now: () => Date.now(),
    wait,
    after: (ms, run) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
    random: () => Math.random(),
  },
});

export const labHarness = createHarnessHolder({
  fetch: (input, init) => window.fetch(input, init),
  copies: contentCopies,
});
