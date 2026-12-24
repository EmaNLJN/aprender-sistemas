import { sessionStore } from '../../entities/session';
import type { BootStage } from '../boot/run-boot';
import { bindWithoutAccount, bootProgressSync, browserEnvironment } from './app-progress-sync';
import { readRememberedAccount } from './remembered-account';

const LOADING_DELAY_MS = 400;

export const LOADING_PROGRESS_MARKUP =
  '<section class="empty-state" data-progress-stage="loading"><p role="status">Cargando tu progreso…</p></section>';

interface ProgressStageDependencies {
  accountId(): number | null;
  boot(userId: number): Promise<void>;
  draw(markup: string): void;
  bindWithoutAccount(): void;
}

export function createProgressStage({
  accountId,
  boot,
  draw,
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
        draw(LOADING_PROGRESS_MARKUP);
      }, LOADING_DELAY_MS);
      try {
        await boot(userId);
      } catch (error) {
        console.error('No se pudo preparar la sincronización del progreso.', error);
        bindWithoutAccount();
      } finally {
        clearTimeout(loadingTimer);
        if (drawn) draw('');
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
  draw(markup) {
    const main = document.getElementById('main');
    if (main) main.innerHTML = markup;
  },
});
