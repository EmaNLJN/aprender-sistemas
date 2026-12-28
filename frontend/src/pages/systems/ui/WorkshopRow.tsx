import type { RefCallback } from 'react';
import { LEVEL_LABELS } from '../../../shared/config/levels';
import type { SystemsWorkshopView } from '../model/types';
import SealMarks from './SealMarks';

interface WorkshopRowProps {
  workshop: SystemsWorkshopView;
  openRef: RefCallback<HTMLButtonElement>;
  onOpen: (workshopId: string) => void;
}

const WorkshopRow = ({ workshop, openRef, onOpen }: WorkshopRowProps) => (
  <article className="sys-row">
    <h4>
      <button ref={openRef} onClick={() => onOpen(workshop.id)}>
        {workshop.title}
      </button>
    </h4>
    <p className="sys-row-subtitle">{workshop.subtitle}</p>
    <p className="sys-row-meta">{`${LEVEL_LABELS[workshop.level]} · ${workshop.minutes} min orientativos`}</p>
    <p className="sys-row-progress">
      <SealMarks seals={workshop.seals} />
      <span>{workshop.completed ? '✓ Tres sellos conseguidos' : `${workshop.seals}/3 sellos`}</span>
    </p>
  </article>
);

export default WorkshopRow;
