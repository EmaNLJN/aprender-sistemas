import { useStore } from 'zustand';
import { AccountChangedDialog } from '../../features/progress-sync';
import { downloadJsonFile } from '../../shared/lib/download-file';
import { reloadLeavingAccount } from '../progress-sync/app-progress-sync';
import { otherAccountExit } from './other-account-exit';

const AccountChangedNotice = () => {
  const leftBehind = useStore(otherAccountExit, (state) => state.leftBehind);
  if (leftBehind === null) return null;
  return (
    <AccountChangedDialog
      lost={leftBehind.lost}
      onDownload={() => {
        if (leftBehind.file !== null) downloadJsonFile(leftBehind.file);
      }}
      onContinue={reloadLeavingAccount}
    />
  );
};

export default AccountChangedNotice;
