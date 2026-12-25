import { createPortal } from 'react-dom';
import { sessionStore } from '../../entities/session';
import { SyncNoticeStrip, type ProgressSync } from '../../features/progress-sync';
import { reauthenticate, type RequestSignIn } from '../../features/sign-in';
import { useGuardedSubmit } from '../../shared/ui/form';
import { browserEnvironment } from '../progress-sync/app-progress-sync';
import { readRememberedAccount } from '../progress-sync/remembered-account';
import useNoticeFocus from './use-notice-focus';

interface SyncNoticesProps {
  readonly sync: ProgressSync;
  readonly noticeHost: HTMLElement;
  readonly requestSignIn: RequestSignIn;
  reloadDocument(): void;
  leaveForOtherAccount(): void;
}

// The same account the progress stage opened: without an answer, the one the browser remembers.
function accountOfThisDocument(): number | null {
  return (
    sessionStore.getState().user?.id ?? readRememberedAccount(browserEnvironment.localStorage())
  );
}

const SyncNotices = ({
  sync,
  noticeHost,
  requestSignIn,
  reloadDocument,
  leaveForOtherAccount,
}: SyncNoticesProps) => {
  useNoticeFocus(noticeHost);

  const signIn = useGuardedSubmit(async () => {
    // No account has the id 0: with none known, whoever signs in is another one.
    const expected = accountOfThisDocument() ?? 0;
    await reauthenticate(expected, { requestSignIn, leaveForOtherAccount });
  });

  return createPortal(
    <SyncNoticeStrip sync={sync} onSignIn={() => void signIn()} reloadDocument={reloadDocument} />,
    noticeHost,
  );
};

export default SyncNotices;
