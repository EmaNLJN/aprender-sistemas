import type { ReactNode, RefObject } from 'react';
import { levelOf, type Exercise } from '../../../../entities/exercise';
import { EXERCISE_LEVEL_LABELS } from '../../../../shared/config/levels';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import type { MissionContextView } from '../../model/mission-bridges';
import MissionContext from './MissionContext';
import PhaseTabs, { type TabRefs } from './PhaseTabs';

interface ExerciseViewProps {
  exercise: Exercise;
  context: MissionContextView | null;
  typeLabel: string;
  backLabel: string;
  position: number;
  total: number;
  phase: ExercisePhase;
  headingRef: RefObject<HTMLHeadingElement | null>;
  tabButtonsRef: TabRefs;
  onBack: () => void;
  onStep: (offset: 1 | -1) => void;
  onPhase: (phase: ExercisePhase) => void;
  children: ReactNode;
}

const ExerciseView = ({
  exercise,
  context,
  typeLabel,
  backLabel,
  position,
  total,
  phase,
  headingRef,
  tabButtonsRef,
  onBack,
  onStep,
  onPhase,
  children,
}: ExerciseViewProps) => (
  <>
    {context && <MissionContext context={context} typeLabel={typeLabel} />}
    <div className="lab-breadcrumb">
      <button className="lab-back" onClick={onBack}>
        {`← ${backLabel}`}
      </button>
      <div className="lab-next-controls">
        <span className="small-label">{`${position} / ${total}`}</span>
        <button
          aria-label="Ejercicio anterior"
          disabled={position === 1}
          onClick={() => onStep(-1)}
        >
          ←
        </button>
        <button
          aria-label="Ejercicio siguiente"
          disabled={position === total}
          onClick={() => onStep(1)}
        >
          →
        </button>
      </div>
    </div>
    <header className="lab-exercise-heading">
      <div className="eyebrow">
        {[
          exercise.language === 'rust' ? 'RUST' : 'GO',
          EXERCISE_LEVEL_LABELS[levelOf(exercise)],
          exercise.topic,
          exercise.kind === 'reparar' ? 'REPARÁ EL CÓDIGO' : 'CONSTRUÍ UNA SOLUCIÓN',
        ].join(' / ')}
      </div>
      <h1 tabIndex={-1} ref={headingRef}>
        {exercise.title}
      </h1>
      <p>{exercise.objective}</p>
    </header>
    <PhaseTabs phase={phase} tabButtonsRef={tabButtonsRef} onPhase={onPhase} />
    <div id="lab-phase-panel" role="tabpanel" aria-labelledby={`lab-tab-${phase}`}>
      {children}
    </div>
  </>
);

export default ExerciseView;
