import type { FunctionComponent } from 'react';
import type { LabExplorerKind, LabExplorerState } from '../../../../entities/exercise/explorers';
import type { SessionChange } from '../../model/lab-session';

interface LabExplorerProps {
  kind: LabExplorerKind;
  language: string;
  state: LabExplorerState;
  onSessionChange: SessionChange;
}

const LabExplorer: FunctionComponent<LabExplorerProps> = () => {
  throw new Error('not implemented');
};

export default LabExplorer;
