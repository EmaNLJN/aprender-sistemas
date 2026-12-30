import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { DRAWERS_VIEW, cabinet } from '../../../scenes/play/drawers';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { CARDS, FIRST_CABINET, keep } from './split-drawer';

const SplitDrawer = () => {
  const [state, setState] = useState(FIRST_CABINET);
  const { drawers, story } = state;
  const scene = useMemo(() => cabinet(drawers), [drawers]);

  return (
    <>
      <Miniature
        scene={scene}
        {...DRAWERS_VIEW}
        label="Cajones de fichas en orden, con lugar para cuatro en cada uno"
      />
      <SceneBench
        status={story}
        note="¿Cuánto lugar queda en cada uno después de partirlo?"
        actions={
          <>
            <div className="exercise-choice" role="group" aria-label="Llega una ficha">
              <span aria-hidden="true">Llega la</span>
              {CARDS.map((card) => (
                <button
                  key={card}
                  aria-label={`Llega la ${card}`}
                  onClick={() => setState(keep(state, card))}
                >
                  {card}
                </button>
              ))}
            </div>
            <button className="button secondary small" onClick={() => setState(FIRST_CABINET)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Los cajones"
          columns={2}
          narrow={1}
          inline
          notes={drawers.map((cards, place) => ({
            key: place,
            head: `cajón ${place}`,
            text: cards.join(' '),
            tone: 'lit',
          }))}
        />
      </SceneBench>
    </>
  );
};

export default SplitDrawer;
