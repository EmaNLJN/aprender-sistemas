import {
  contentCopies,
  copyOf,
  createApiContentSource,
  type ContentReading,
} from '../../shared/api/content';
import { mountAccountRoot } from '../account/mount-account-root';
import { keepsNoContentCopy } from '../account/shared-computer';
import { CONTENT_COPY_SAVED_EVENT } from '../content/content';
import { rememberPublishedVersion } from '../progress-sync/content-version';
import {
  attemptBudget,
  readSessionForContent,
  sessionStage,
  signInFromBoot,
  tokenStage,
} from './account-stages';
import { createContentGate } from './content-gate';
import { showCopyNotice } from './copy-notice';
import { createGateView } from './gate-view';

const LOADING_DELAY_MS = 400;

function announceCopySaved(saved: boolean): void {
  window.dispatchEvent(new CustomEvent(CONTENT_COPY_SAVED_EVENT, { detail: { saved } }));
}

function afterPublish(reading: ContentReading): void {
  rememberPublishedVersion(reading.version);
  if (reading.origin === 'offline-copy') {
    showCopyNotice(reading.confirmedAt);
    // The synchronization goes on over the copy: what it has to say needs the account root.
    mountAccountRoot();
    return;
  }
  if (keepsNoContentCopy()) {
    announceCopySaved(false);
    return;
  }
  void contentCopies.write(copyOf(reading), reading.copyMark).then(announceCopySaved);
}

export const contentGate = createContentGate({
  source: createApiContentSource({
    fetch: (input, init) => window.fetch(input, init),
    readSession: (request) => {
      const bootRead = sessionStage.takeRead();
      return bootRead === null ? readSessionForContent(request) : Promise.resolve(bootRead);
    },
    requestAccess: async () => {
      await attemptBudget.restartAfter(() =>
        signInFromBoot({ presentation: 'page', reason: 'expired' }),
      );
    },
    copies: contentCopies,
    mayUseCopy: () => !tokenStage.hadToken,
    remainingMs: () => attemptBudget.remainingMs(),
    now: () => new Date(),
  }),
  view: createGateView(),
  budget: attemptBudget,
  loadingDelayMs: LOADING_DELAY_MS,
  onPublished: afterPublish,
});
