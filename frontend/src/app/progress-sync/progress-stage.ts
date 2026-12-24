import { sessionStore } from '../../entities/session';
import type { BootStage } from '../boot/run-boot';
import { bootProgressSync } from './app-progress-sync';

export const progressStage: BootStage = {
  name: 'progressStage',
  async run() {
    const user = sessionStore.getState().user;
    if (user === null) return;
    try {
      await bootProgressSync(user.id);
    } catch (error) {
      console.error('No se pudo preparar la sincronización del progreso.', error);
    }
  },
};
