import type { FunctionComponent } from 'react';
import type { Exercise, LabRecord } from '../../../../entities/exercise';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';

interface ReflectPhaseProps {
  exercise: Exercise;
  record: LabRecord;
  isLast: boolean;
  lastLabel: string;
  notify: (message: string) => void;
  onPhase: (phase: ExercisePhase) => void;
  onNext: () => void;
}

const ReflectPhase: FunctionComponent<ReflectPhaseProps> = () => {
  throw new Error('not implemented');
};

export default ReflectPhase;
