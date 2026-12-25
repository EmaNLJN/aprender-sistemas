import { useStore } from 'zustand';
import type { ProgressSync } from '../model/types';
import { accountLine } from './account-line';

const AccountStatusLine = ({ sync }: { readonly sync: ProgressSync }) => {
  const status = useStore(sync.state, (state) => state.status);
  const line = accountLine(status);
  if (line === null) return null;
  return (
    <div className="save-status account-status">
      <span className={`status-dot account-status-dot--${line.family}`} aria-hidden="true" />
      <span>{line.text}</span>
    </div>
  );
};

export default AccountStatusLine;
