import { useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  HINT_LIMIT,
  ensureRecord,
  hintPatch,
  labStore,
  type Exercise,
  type LabRecord,
} from '../../../../entities/exercise';
import { saveLab } from '../../model/mission-engines';
import { viewOf } from '../../model/record-view';

interface HintsPanelProps {
  exercise: Exercise;
  record: LabRecord;
  runButton?: ReactNode;
  restoreButton?: ReactNode;
}

const HintsPanel = ({ exercise, record, runButton, restoreButton }: HintsPanelProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const hintButtonRef = useRef<HTMLButtonElement>(null);
  const { hints } = viewOf(record);

  const askHint = () => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the new hint has to exist before the panel scrolls to it
    flushSync(() => {
      const current = ensureRecord(labStore.getProgress(), exercise.id);
      Object.assign(current, hintPatch(current));
      saveLab();
    });
    hintButtonRef.current?.focus({ preventScroll: true });
    panelRef.current?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <>
      <div className="exercise-actions">
        {runButton}
        <button
          className="button secondary"
          disabled={hints >= HINT_LIMIT}
          ref={hintButtonRef}
          onClick={askHint}
        >
          {hints ? 'Otra pista' : 'Dame una pista'}
        </button>
        {restoreButton}
      </div>
      <div className="exercise-hints" ref={panelRef}>
        <div className="exercise-hints-top">
          <h3>Un empujón, si lo necesitás.</h3>
          <span>{`${hints}/3 pistas`}</span>
        </div>
        {exercise.hints.slice(0, hints).map((hint, index) => (
          <div className="exercise-hint" key={hint}>
            <strong>{`Pista ${index + 1}`}</strong>
            {hint}
          </div>
        ))}
      </div>
    </>
  );
};

export default HintsPanel;
