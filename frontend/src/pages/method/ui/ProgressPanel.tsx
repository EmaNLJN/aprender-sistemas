import type { FunctionComponent } from 'react';
import type { RouteStore } from '../../../entities/guide';
import type { ProgressBackup } from '../../../features/progress-backup';

interface ProgressPanelProps {
  readonly progressBackup: ProgressBackup;
  readonly store: RouteStore;
  notify(message: string): void;
}

const ProgressPanel: FunctionComponent<ProgressPanelProps> = () => {
  throw new Error('not implemented');
};

export default ProgressPanel;
