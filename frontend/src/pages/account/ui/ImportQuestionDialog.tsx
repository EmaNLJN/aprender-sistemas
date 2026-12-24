import { useProgressSync } from '../../../features/progress-sync';
import ImportQuestionFlow from './ImportQuestionFlow';

interface ImportQuestionDialogProps {
  reloadDocument(): void;
}

const ImportQuestionDialog = ({ reloadDocument }: ImportQuestionDialogProps) => {
  const sync = useProgressSync();
  if (sync === null) return null;
  return <ImportQuestionFlow sync={sync} reloadDocument={reloadDocument} />;
};

export default ImportQuestionDialog;
