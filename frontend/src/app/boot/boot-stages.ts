import { getContent } from '../content/content';
import { labApi } from '../lab/lab-api';
import { progressStage } from '../progress-sync/progress-stage';
import { appNavigator } from '../router/app-navigator';
import { initCampaign, initSystems } from '../routes/page-engines';
import { openRoute } from '../shell/shell-state';
import { notify } from '../shell/toast';
import { watchSync } from '../shell/watch-sync';
import { sessionStage, tokenStage } from './account-stages';
import { contentGate } from './content-stage';
import type { BootStage } from './run-boot';
import { createShellStage } from './shell-stage';

const shellStage = createShellStage({
  openLab() {
    labApi.init();
    return labApi.loadWarning();
  },
  openRoute: () => openRoute(getContent().guide),
  openCampaign: () => initCampaign(getContent()),
  openSystems: () => initSystems(getContent()),
  startNavigation: () => appNavigator.start(),
  notify,
  watchSync: () => watchSync(notify),
});

export const BOOT_STAGES: readonly BootStage[] = [
  tokenStage,
  sessionStage,
  contentGate,
  progressStage,
  shellStage,
];
