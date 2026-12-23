import { useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  HINT_LIMIT,
  ensureRecord,
  hintPatch,
  labStore,
  revealSolutionPatch,
  type Exercise,
  type LabRecord,
} from '../../../../entities/exercise';
import { preformatted } from '../../lib/browser';
import { saveLab } from '../../model/mission-engines';
import { viewOf } from '../../model/record-view';

interface HintsPanelProps {
  exercise: Exercise;
  record: LabRecord;
  onLoadSolution: () => void;
}

const HintsPanel = ({ exercise, record, onLoadSolution }: HintsPanelProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const hintButtonRef = useRef<HTMLButtonElement>(null);
  const solutionRef = useRef<HTMLDetailsElement>(null);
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

  const revealSolution = () => {
    if (solutionRef.current?.open) return;
    Object.assign(ensureRecord(labStore.getProgress(), exercise.id), revealSolutionPatch());
    saveLab();
  };

  return (
    <div className="lab-hints" ref={panelRef}>
      <div className="hints-top">
        <h3>Un empujón, si lo necesitás.</h3>
        <span>{`${hints}/3 pistas`}</span>
      </div>
      {exercise.hints.slice(0, hints).map((hint, index) => (
        <div className="hint-item" key={hint}>
          <strong>{`PISTA ${index + 1}`}</strong>
          {hint}
        </div>
      ))}
      <button
        className="button small secondary"
        disabled={hints >= HINT_LIMIT}
        ref={hintButtonRef}
        onClick={askHint}
      >
        {hints ? 'Otra pista' : 'Dame una pista'}
      </button>
      <details className="solution-panel" id="lab-solution" ref={solutionRef}>
        <summary onClick={revealSolution}>Ver una solución razonada</summary>
        <p>
          Usarla como apoyo es válido. Después cerrala y reconstruí la idea. Este intento quedará
          identificado como práctica con solución.
        </p>
        <pre className="solution-code" translate="no">
          {preformatted(exercise.solution)}
        </pre>
        <p>{exercise.review.success}</p>
        <button className="button small secondary" onClick={onLoadSolution}>
          Cargarla y experimentar
        </button>
      </details>
    </div>
  );
};

export default HintsPanel;
