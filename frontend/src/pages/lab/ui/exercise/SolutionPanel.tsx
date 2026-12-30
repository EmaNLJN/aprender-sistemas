import { useRef } from 'react';
import {
  ensureRecord,
  labStore,
  revealSolutionPatch,
  type Exercise,
} from '../../../../entities/exercise';
import { preformatted } from '../../lib/browser';
import { saveLab } from '../../model/mission-engines';

interface SolutionPanelProps {
  exercise: Exercise;
  locked?: boolean;
  onLoadSolution: () => void;
}

const SolutionPanel = ({ exercise, locked = false, onLoadSolution }: SolutionPanelProps) => {
  const solutionRef = useRef<HTMLDetailsElement>(null);

  const revealSolution = () => {
    if (solutionRef.current?.open) return;
    Object.assign(ensureRecord(labStore.getProgress(), exercise.id), revealSolutionPatch());
    saveLab();
  };

  if (locked)
    return (
      <p className="exercise-note" id="lab-solution">
        En los desafíos, la solución razonada se abre cuando tu función pasa todos los casos.
      </p>
    );
  return (
    <details className="exercise-fold exercise-solution" id="lab-solution" ref={solutionRef}>
      <summary onClick={revealSolution}>Ver una solución razonada</summary>
      <p>
        Usarla como apoyo es válido. Después cerrala y reconstruí la idea. Este intento quedará
        identificado como práctica con solución.
      </p>
      <pre className="exercise-code" translate="no">
        {preformatted(exercise.solution)}
      </pre>
      <p>{exercise.review.success}</p>
      <button className="button small secondary" onClick={onLoadSolution}>
        Cargarla y experimentar
      </button>
    </details>
  );
};

export default SolutionPanel;
