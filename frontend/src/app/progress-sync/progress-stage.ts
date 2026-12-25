import { sessionStore } from '../../entities/session';
import { progressView } from '../boot/boot-screens';
import type { BootStage } from '../boot/run-boot';
import { bindWithoutAccount, bootProgressSync, browserEnvironment } from './app-progress-sync';
import { readRememberedAccount } from './remembered-account';

const LOADING_DELAY_MS = 400;

interface ProgressStageDependencies {
  accountId(): number | null;
  boot(userId: number): Promise<void>;
  readonly view: { showLoading(): void; clear(): void };
  bindWithoutAccount(): void;
}

export function createProgressStage({
  accountId,
  boot,
  view,
  bindWithoutAccount,
}: ProgressStageDependencies): BootStage {
  return {
    name: 'progressStage',
    async run() {
      const userId = accountId();
      if (userId === null) {
        bindWithoutAccount();
        return;
      }
      let drawn = false;
      const loadingTimer = setTimeout(() => {
        drawn = true;
        view.showLoading();
      }, LOADING_DELAY_MS);
      try {
        await boot(userId);
      } catch (error) {
        console.error('No se pudo preparar la sincronización del progreso.', error);
        bindWithoutAccount();
      } finally {
        clearTimeout(loadingTimer);
        if (drawn) view.clear();
      }
    },
  };
}

export const progressStage = createProgressStage({
  // Without an answer of the session, the account that last saved in this browser (ADR 0003).
  accountId: () =>
    sessionStore.getState().user?.id ?? readRememberedAccount(browserEnvironment.localStorage()),
  boot: bootProgressSync,
  bindWithoutAccount,
  view: progressView,
});
