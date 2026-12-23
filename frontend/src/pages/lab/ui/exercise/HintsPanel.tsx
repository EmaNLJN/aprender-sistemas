import type { FunctionComponent } from 'react';
import type { Exercise, LabRecord } from '../../../../entities/exercise';

interface HintsPanelProps {
  exercise: Exercise;
  record: LabRecord;
  onLoadSolution: () => void;
}

const HintsPanel: FunctionComponent<HintsPanelProps> = () => {
  throw new Error('not implemented');
};

export default HintsPanel;
