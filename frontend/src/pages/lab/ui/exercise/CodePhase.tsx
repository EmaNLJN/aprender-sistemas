import type { FunctionComponent } from 'react';
import type { Exercise, LabRecord } from '../../../../entities/exercise';
import type { ExerciseRunner, ProgramBuilder } from '../../../../features/run-exercise';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';

interface CodePhaseProps {
  exercise: Exercise;
  record: LabRecord;
  runner: ExerciseRunner;
  running: boolean;
  runningHere: boolean;
  programBuilder: ProgramBuilder;
  notify: (message: string) => void;
  onPhase: (phase: ExercisePhase) => void;
}

const CodePhase: FunctionComponent<CodePhaseProps> = () => {
  throw new Error('not implemented');
};

export default CodePhase;
