import type { ReactNode, RefObject } from 'react';
import { worldState, type DerivedWorld, type WorldState } from '../../../entities/campaign';
import { LEVEL_LABELS } from '../../../shared/config/levels';

interface SelectedWorldProps {
  world: DerivedWorld;
  sectionRef: RefObject<HTMLElement | null>;
  titleRef: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}

const STAGE_LABELS: Record<WorldState, string> = {
  complete: 'Mundo completado',
  available: 'Tu expedición',
  locked: 'Próxima frontera',
};

const SelectedWorld = ({ world, sectionRef, titleRef, children }: SelectedWorldProps) => (
  <section
    className="quest-world"
    id="quest-world"
    aria-labelledby="quest-world-title"
    ref={sectionRef}
  >
    <div className="quest-world-head">
      <div>
        <h2 id="quest-world-title" className="section-title" tabIndex={-1} ref={titleRef}>
          {world.title}
        </h2>
        <span className="quest-stage">
          {`${LEVEL_LABELS[world.level]} / ${STAGE_LABELS[worldState(world)]}`}
        </span>
        <p>{world.subtitle}</p>
      </div>
      <span className="world-score">
        {world.score}
        <small>{`/ ${world.maxScore} XP`}</small>
      </span>
    </div>
    <div className="concept-chips">
      {world.concepts?.map((concept) => (
        <span key={concept}>{concept}</span>
      ))}
    </div>
    {children}
  </section>
);

export default SelectedWorld;
