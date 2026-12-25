import type { ReactNode } from 'react';
import { ProgressSyncContext } from '../../features/progress-sync';
import { OtherAccountExitContext, SignOutProgressContext } from '../../features/sign-in';
import { SharedComputerContext } from '../../pages/account';
import { ApiClientContext } from '../../shared/api/http';
import { apiClient } from '../account/api-client';
import { leaveForOtherAccount } from '../account/other-account-exit';
import { appSharedComputer } from '../account/shared-computer';
import { appProgressSync } from '../progress-sync/app-progress-sync';
import { createSignOutPort } from '../progress-sync/sign-out-port';
import { UrlStateProvider } from './url-state';

const signOutPort = createSignOutPort();

const AppProviders = ({ children }: { readonly children: ReactNode }) => (
  <ApiClientContext value={apiClient}>
    <OtherAccountExitContext value={leaveForOtherAccount}>
      <SignOutProgressContext value={signOutPort}>
        <ProgressSyncContext value={appProgressSync()}>
          <SharedComputerContext value={appSharedComputer()}>
            <UrlStateProvider>{children}</UrlStateProvider>
          </SharedComputerContext>
        </ProgressSyncContext>
      </SignOutProgressContext>
    </OtherAccountExitContext>
  </ApiClientContext>
);

export default AppProviders;
