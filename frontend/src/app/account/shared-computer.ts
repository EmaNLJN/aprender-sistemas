import { sessionStore } from '../../entities/session';
import type { EnumerableStorage, ProgressSync } from '../../features/progress-sync';
import type { SharedComputer } from '../../pages/account';
import { forgetContentCopy } from '../../shared/api/content';
import {
  appProgressSync,
  browserEnvironment,
  chooseMode,
} from '../progress-sync/app-progress-sync';

export interface SharedComputerOwners {
  readonly progress: Pick<ProgressSync, 'enterSharedMode' | 'leaveSharedMode'>;
  forgetContentCopy(): Promise<void>;
}

export interface ContentCopyEnvironment {
  userId(): number | null;
  localStorage(): EnumerableStorage | null;
}

export function createSharedComputer(owners: SharedComputerOwners): SharedComputer {
  let left = false;
  return {
    async enter() {
      await owners.progress.enterSharedMode();
      await owners.forgetContentCopy();
    },
    leave() {
      owners.progress.leaveSharedMode();
      left = true;
    },
    hasLeft: () => left,
  };
}

let shared: SharedComputer | null = null;

export function appSharedComputer(): SharedComputer {
  shared ??= createSharedComputer({ progress: appProgressSync(), forgetContentCopy });
  return shared;
}

const browserCopyEnvironment: ContentCopyEnvironment = {
  userId: () => sessionStore.getState().user?.id ?? null,
  localStorage: () => browserEnvironment.localStorage(),
};

// F11d-1: the content gate publishes before the progress stage boots, so the choice is read from
// the storage.
export function keepsNoContentCopy(
  environment: ContentCopyEnvironment = browserCopyEnvironment,
): boolean {
  const userId = environment.userId();
  if (userId === null) return false;
  return chooseMode(environment.localStorage(), userId) === 'shared';
}
