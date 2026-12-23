import type { FunctionComponent } from 'react';
import type { Exercise, LabRecord } from '../../../../entities/exercise';

interface PredictionCardProps {
  exercise: Exercise;
  record: LabRecord;
  notify: (message: string) => void;
}

const PredictionCard: FunctionComponent<PredictionCardProps> = () => {
  throw new Error('not implemented');
};

export default PredictionCard;
