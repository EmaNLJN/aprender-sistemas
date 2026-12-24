import { campaignEngine } from '../../entities/campaign';
import { routeStore } from '../../entities/guide';
import { systemsEngine } from '../../entities/systems-workshop';
import { createProgressBackup, type ProgressBackup } from '../../features/progress-backup';
import { focusTimer } from '../../pages/route';
import { resetSimulations } from '../../pages/systems/session';
import { getContent } from '../content/content';
import { createProgressAreas, type LegacyProgressWindow } from './progress-areas';

let instance: ProgressBackup | null = null;

function legacyWindow(): LegacyProgressWindow {
  return window as unknown as LegacyProgressWindow;
}

function createAppProgressBackup(): ProgressBackup {
  return createProgressBackup({
    guide: getContent().guide,
    areas: createProgressAreas({
      route: routeStore,
      campaign: campaignEngine,
      systems: systemsEngine,
      legacy: legacyWindow,
    }),
    sessionResets: [resetSimulations, () => focusTimer.reset()],
  });
}

export function appProgressBackup(): ProgressBackup {
  instance ??= createAppProgressBackup();
  return instance;
}
