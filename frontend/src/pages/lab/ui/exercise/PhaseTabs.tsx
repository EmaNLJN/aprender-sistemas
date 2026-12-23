import type { KeyboardEvent, RefObject } from 'react';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';

const PHASES: readonly (readonly [ExercisePhase, string])[] = [
  ['learn', 'Descubrí'],
  ['code', 'Experimentá'],
  ['reflect', 'Explicá'],
];
const PHASE_KEYS = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];

export type TabRefs = RefObject<Partial<Record<ExercisePhase, HTMLButtonElement | null>>>;

interface PhaseTabsProps {
  phase: ExercisePhase;
  tabButtonsRef: TabRefs;
  onPhase: (phase: ExercisePhase) => void;
}

function phaseAfterKey(phase: ExercisePhase, key: string): ExercisePhase {
  const index = PHASES.findIndex(([id]) => id === phase);
  if (key === 'Home') return PHASES[0][0];
  if (key === 'End') return PHASES[2][0];
  return PHASES[(index + (key === 'ArrowRight' ? 1 : 2)) % 3][0];
}

const PhaseTabs = ({ phase, tabButtonsRef, onPhase }: PhaseTabsProps) => {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!PHASE_KEYS.includes(event.key)) return;
    event.preventDefault();
    onPhase(phaseAfterKey(phase, event.key));
  };

  return (
    <div className="lab-tabs" role="tablist" aria-label="Pasos del desafío">
      {PHASES.map(([id, title], index) => (
        <button
          key={id}
          id={`lab-tab-${id}`}
          className="lab-tab"
          role="tab"
          aria-selected={phase === id}
          aria-controls="lab-phase-panel"
          tabIndex={phase === id ? 0 : -1}
          ref={(node) => {
            tabButtonsRef.current[id] = node;
          }}
          onClick={() => onPhase(id)}
          onKeyDown={onKeyDown}
        >
          <span>{`0${index + 1}`}</span>
          {` ${title}`}
        </button>
      ))}
    </div>
  );
};

export default PhaseTabs;
