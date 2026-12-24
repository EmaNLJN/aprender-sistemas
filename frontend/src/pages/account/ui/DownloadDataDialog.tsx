import type { FunctionComponent } from 'react';

interface DownloadDataDialogProps {
  save(blob: Blob, filename: string): void;
  onClose(): void;
}

const DownloadDataDialog: FunctionComponent<DownloadDataDialogProps> = () => {
  throw new Error('not implemented');
};

export default DownloadDataDialog;
