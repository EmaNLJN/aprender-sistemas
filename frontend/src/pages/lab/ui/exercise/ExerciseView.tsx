import type { ReactNode, RefObject } from 'react';
import {
  SECTION_LABELS,
  labStore,
  isChallenge,
  reviewStateOf,
  sectionOf,
  type Exercise,
} from '../../../../entities/exercise';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import type { MissionContextView } from '../../model/mission-bridges';
import MissionContext from './MissionContext';
import PhaseTabs, { type TabRefs } from './PhaseTabs';
import SceneHeader from './SceneHeader';
import ExerciseScene from './scene/ExerciseScene';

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

function workLabelOf(exercise: Exercise): string {
  if (isChallenge(exercise)) return 'Desafío';
  return exercise.kind === 'reparar' ? 'Repará el código' : 'Construí una solución';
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
}: ExerciseViewProps) => {
  const record = labStore.getProgress().records[exercise.id] ?? {};
  const solved = reviewStateOf(exercise, record, false).kind === 'passed';
  return (
    <div className="exercise">
      <ExerciseScene exercise={exercise} solved={solved}>
        <SceneHeader
          backLabel={backLabel}
          position={position}
          total={total}
          onBack={onBack}
          onStep={onStep}
        />
      </ExerciseScene>
      <div className="exercise-steps">
        {context && <MissionContext context={context} typeLabel={typeLabel} />}
        <PhaseTabs phase={phase} tabButtonsRef={tabButtonsRef} onPhase={onPhase} />
        <header className="exercise-heading">
          <p className="exercise-kicker">
            {[
              exercise.language === 'rust' ? 'Rust' : 'Go',
              SECTION_LABELS[sectionOf(exercise)],
              exercise.topic,
              workLabelOf(exercise),
            ].join(' / ')}
          </p>
          <h1 tabIndex={-1} ref={headingRef}>
            {exercise.title}
          </h1>
          <p className="exercise-objective">{exercise.objective}</p>
        </header>
        <div id="lab-phase-panel" role="tabpanel" aria-labelledby={`lab-tab-${phase}`}>
          {children}
        </div>
      </div>
    </div>
  );
};

export default ExerciseView;
