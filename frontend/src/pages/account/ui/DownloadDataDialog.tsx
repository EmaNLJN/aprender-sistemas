import { useState } from 'react';
import AccountResult from './AccountResult';
import AccountSubdialog from './AccountSubdialog';
import { DATA_DESCRIPTION, DATA_TITLE, dataSaved } from './account-texts';
import DownloadDataForm from './DownloadDataForm';

interface DownloadDataDialogProps {
  save(blob: Blob, filename: string): void;
  onClose(): void;
}

const DownloadDataDialog = ({ save, onClose }: DownloadDataDialogProps) => {
  const [savedAs, setSavedAs] = useState<string | null>(null);
  return (
    <AccountSubdialog title={DATA_TITLE} onClose={onClose}>
      {savedAs === null ? (
        <>
          <p>{DATA_DESCRIPTION}</p>
          <DownloadDataForm save={save} onSaved={setSavedAs} />
        </>
      ) : (
        <AccountResult message={dataSaved(savedAs)} actionLabel="Volver" onAction={onClose} />
      )}
    </AccountSubdialog>
  );
};

export default DownloadDataDialog;
