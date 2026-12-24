import { sessionStore } from '../../entities/session';
import type { BootStage } from '../boot/run-boot';
import { bootProgressSync } from './app-progress-sync';

const LOADING_DELAY_MS = 400;

export const LOADING_PROGRESS_MARKUP =
  '<section class="empty-state" data-progress-stage="loading"><p role="status">Cargando tu progreso…</p></section>';

interface ProgressStageDependencies {
  accountId(): number | null;
  boot(userId: number): Promise<void>;
  draw(markup: string): void;
}

export function createProgressStage({
  accountId,
  boot,
  draw,
}: ProgressStageDependencies): BootStage {
  return {
    name: 'progressStage',
    async run() {
      const userId = accountId();
      if (userId === null) return;
      let drawn = false;
      const loadingTimer = setTimeout(() => {
        drawn = true;
        draw(LOADING_PROGRESS_MARKUP);
      }, LOADING_DELAY_MS);
      try {
        await boot(userId);
      } catch (error) {
        console.error('No se pudo preparar la sincronización del progreso.', error);
      } finally {
        clearTimeout(loadingTimer);
        if (drawn) draw('');
      }
    },
  };
}

export const progressStage = createProgressStage({
  accountId: () => sessionStore.getState().user?.id ?? null,
  boot: bootProgressSync,
  draw(markup) {
    const main = document.getElementById('main');
    if (main) main.innerHTML = markup;
  },
});
