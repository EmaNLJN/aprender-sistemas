import type { FunctionComponent } from 'react';

interface DownloadDataFormProps {
  save(blob: Blob, filename: string): void;
  onSaved(filename: string): void;
}

const DownloadDataForm: FunctionComponent<DownloadDataFormProps> = () => {
  throw new Error('not implemented');
};

export default DownloadDataForm;
