import {
  contentCopies,
  copyOf,
  createApiContentSource,
  type ContentReading,
} from '../../shared/api/content';
import { keepsNoContentCopy } from '../account/shared-computer';
import { CONTENT_COPY_SAVED_EVENT } from '../content/content';
import { browserEnvironment } from '../progress-sync/app-progress-sync';
import { rememberPublishedVersion } from '../progress-sync/content-version';
import { reloadOtherTabs } from '../progress-sync/remembered-account';
import { requestSignIn } from '../../features/sign-in';
import { attemptBudget, sessionStage, tokenStage } from './account-stages';
import { gateView } from './boot-screens';
import { createContentGate } from './content-gate';
import { showCopyNotice } from './copy-notice';

const LOADING_DELAY_MS = 400;

function announceCopySaved(saved: boolean): void {
  window.dispatchEvent(new CustomEvent(CONTENT_COPY_SAVED_EVENT, { detail: { saved } }));
}

function afterPublish(reading: ContentReading): void {
  rememberPublishedVersion(reading.version);
  if (reading.origin === 'offline-copy') {
    showCopyNotice(reading.confirmedAt);
    return;
  }
  if (keepsNoContentCopy()) {
    // One may be left: a reload can cut off the forgetting when the mode is turned on.
    void contentCopies.clear().then(() => announceCopySaved(false));
    return;
  }
  // A tab of the version before drops from the browser the records of the exercises it does not know.
  if (reading.replacedOtherFormat) reloadOtherTabs(browserEnvironment.localStorage());
  void contentCopies.write(copyOf(reading), reading.copyMark).then(announceCopySaved);
}

export const contentGate = createContentGate({
  source: createApiContentSource({
    fetch: (input, init) => window.fetch(input, init),
    readSession: (request) => {
      const bootRead = sessionStage.takeRead();
      return bootRead === null ? sessionStage.readAgain(request) : Promise.resolve(bootRead);
    },
    requestAccess: async () => {
      await attemptBudget.restartAfter(() =>
        requestSignIn({ presentation: 'page', reason: 'expired' }),
      );
    },
    copies: contentCopies,
    mayUseCopy: () => !tokenStage.hadToken,
    remainingMs: () => attemptBudget.remainingMs(),
    now: () => new Date(),
  }),
  view: gateView,
  budget: attemptBudget,
  loadingDelayMs: LOADING_DELAY_MS,
  onPublished: afterPublish,
});
