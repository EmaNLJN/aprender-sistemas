import { campaignEngine } from '../../entities/campaign';
import { routeStore } from '../../entities/guide';
import { sessionStore } from '../../entities/session';
import { systemsEngine } from '../../entities/systems-workshop';
import { createProgressBackup, type ProgressBackup } from '../../features/progress-backup';
import { reauthenticate, requestSignIn } from '../../features/sign-in';
import { focusTimer } from '../../pages/route';
import { resetSimulations } from '../../pages/systems/session';
import { apiClient } from '../account/api-client';
import { leaveForOtherAccount } from '../account/other-account-exit';
import { getContent } from '../content/content';
import { labApi } from '../legacy/lab-api';
import { appProgressSync } from '../progress-sync/app-progress-sync';
import { createProgressAreas } from './progress-areas';
import { createServerReset } from './server-reset';
import { beginningOwnReset, withProgressSync } from './with-progress-sync';

let instance: ProgressBackup | null = null;

function createAppProgressBackup(): ProgressBackup {
  const sync = appProgressSync();
  const serverReset = createServerReset({
    client: apiClient,
    accountId: () => sessionStore.getState().user?.id ?? null,
    reauthenticate: (expectedUserId) =>
      reauthenticate(expectedUserId, { requestSignIn, leaveForOtherAccount }),
  });
  const backup = createProgressBackup({
    guide: getContent().guide,
    areas: createProgressAreas({
      route: routeStore,
      lab: labApi,
      campaign: campaignEngine,
      systems: systemsEngine,
    }),
    sessionResets: [resetSimulations, () => focusTimer.reset()],
    serverReset: beginningOwnReset(serverReset, sync),
  });
  return withProgressSync(backup, sync);
}

export function appProgressBackup(): ProgressBackup {
  instance ??= createAppProgressBackup();
  return instance;
}
