import { useStore } from 'zustand';
import { accountLine, type ProgressSync } from '../../../features/progress-sync';
import { PROGRESS_LABEL } from './account-texts';

const AccountProgressLine = ({ sync }: { readonly sync: ProgressSync }) => {
  const status = useStore(sync.state, (state) => state.status);
  const line = accountLine(status);
  if (line === null) return null;
  return (
    <dl className="account-progress">
      <dt>{PROGRESS_LABEL}</dt>
      <dd>{line.text}</dd>
    </dl>
  );
};

export default AccountProgressLine;
