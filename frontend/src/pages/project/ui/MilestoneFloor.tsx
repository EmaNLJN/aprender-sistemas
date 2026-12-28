import type { CSSProperties } from 'react';
import { PAINT, type PaintName } from '../../../shared/ui/miniature';
import type { MilestoneView } from '../model/project-progress';

interface MilestoneFloorProps {
  milestone: MilestoneView;
  paint: PaintName;
  onToggle: () => void;
}

const MilestoneFloor = ({ milestone, paint, onToggle }: MilestoneFloorProps) => (
  <article className="project-floor" style={{ '--floor': PAINT[paint].left } as CSSProperties}>
    <label className="project-check">
      <input
        type="checkbox"
        aria-label={`Completar hito: ${milestone.title}`}
        checked={milestone.completed}
        onChange={onToggle}
      />
    </label>
    <div className="project-floor-text">
      <h3>{milestone.heading}</h3>
      <p>{milestone.task}</p>
      <p className="project-done-when">
        <strong>Está listo cuando:</strong>
        {` ${milestone.doneWhen}`}
      </p>
      <details>
        <summary>Necesito una pista</summary>
        <p>{milestone.hint}</p>
      </details>
    </div>
  </article>
);

export default MilestoneFloor;
