import { useStore } from 'zustand';
import { accountLine, type ProgressSync } from '../../../features/progress-sync';
import { ANOTHER_ACCOUNT_LINE, PROGRESS_LABEL } from './account-texts';

const AccountProgressLine = ({ sync }: { readonly sync: ProgressSync }) => {
  const status = useStore(sync.state, (state) => state.status);
  // The engine stops with another account in the session, and its status stays where it was.
  const changed = useStore(sync.state, (state) => state.accountMismatch !== null);
  const line = changed ? ANOTHER_ACCOUNT_LINE : (accountLine(status)?.text ?? null);
  if (line === null) return null;
  return (
    <dl className="account-progress">
      <dt>{PROGRESS_LABEL}</dt>
      <dd>{line}</dd>
    </dl>
  );
};

export default AccountProgressLine;
