import type { FunctionComponent } from 'react';
import type { ProgressBackup } from '../../../features/progress-backup';

interface ResetDialogProps {
  onConfirm(): ReturnType<ProgressBackup['resetAll']>;
  onDone(notice: string): void;
  onClose(): void;
}

const ResetDialog: FunctionComponent<ResetDialogProps> = () => {
  throw new Error('not implemented');
};

export default ResetDialog;
