import type { FunctionComponent } from 'react';
import type { ProgressBackup } from '../../../features/progress-backup';

interface BackupsPanelProps {
  readonly progressBackup: ProgressBackup;
  notify(message: string): void;
}

const BackupsPanel: FunctionComponent<BackupsPanelProps> = () => {
  throw new Error('not implemented');
};

export default BackupsPanel;
