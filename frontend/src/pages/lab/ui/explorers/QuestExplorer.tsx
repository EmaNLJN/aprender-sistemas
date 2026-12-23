import type { FunctionComponent } from 'react';
import type { QuestExplorerInfo, QuestState } from '../../../../entities/exercise/explorers';
import type { Exercise } from '../../../../entities/exercise';
import type { SessionChange } from '../../model/lab-session';

interface QuestExplorerProps {
  exercise: Exercise;
  info: QuestExplorerInfo;
  state: QuestState | undefined;
  onSessionChange: SessionChange;
}

const QuestExplorer: FunctionComponent<QuestExplorerProps> = () => {
  throw new Error('not implemented');
};

export default QuestExplorer;
