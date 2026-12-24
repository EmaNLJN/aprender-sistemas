import { campaignEngine } from '../../entities/campaign';
import { routeStore } from '../../entities/guide';
import { sessionStore } from '../../entities/session';
import { systemsEngine } from '../../entities/systems-workshop';
import { createProgressBackup, type ProgressBackup } from '../../features/progress-backup';
import { reauthenticate, requestSignIn } from '../../features/sign-in';
import { focusTimer } from '../../pages/route';
import { resetSimulations } from '../../pages/systems/session';
import { reloadDocument } from '../../shared/lib/reload-document';
import { apiClient } from '../account/api-client';
import { getContent } from '../content/content';
import { createProgressAreas, type LegacyProgressWindow } from './progress-areas';
import { createServerReset } from './server-reset';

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
    serverReset: createServerReset({
      client: apiClient,
      accountId: () => sessionStore.getState().user?.id ?? null,
      reauthenticate: (expectedUserId) =>
        reauthenticate(expectedUserId, { requestSignIn, reloadDocument }),
    }),
  });
}

export function appProgressBackup(): ProgressBackup {
  instance ??= createAppProgressBackup();
  return instance;
}
