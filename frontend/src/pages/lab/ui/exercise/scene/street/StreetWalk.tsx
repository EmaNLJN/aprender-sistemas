import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { STREET_VIEW, streetWalk } from '../../../scenes/play/street';
import Choice from '../Choice';
import SceneBench from '../SceneBench';
import { FIRST_WALK, SIZES, STEPS, storyOf, walk } from './street-walk';

const StreetWalk = ({ cell }: { cell: 'casa' | 'casillero' }) => {
  const [state, setState] = useState(FIRST_WALK);
  const { address, size } = state;
  const scene = useMemo(() => streetWalk(address, size), [address, size]);

  return (
    <>
      <Miniature
        scene={scene}
        {...STREET_VIEW}
        label="Una calle cortada en páginas iguales, y una persona que camina"
      />
      <SceneBench
        status={storyOf(state, cell)}
        note="¿Qué pasa con el lugar cada vez que cambia la página?"
        actions={
          <>
            <Choice
              legend="Páginas de"
              options={SIZES.map((value) => ({ value, label: String(value) }))}
              value={size}
              onChange={(next) => setState({ address, size: next, stopped: false })}
            />
            <div className="exercise-keys" role="group" aria-label="Caminar">
              {STEPS.map((step) => (
                <button key={step} className="button" onClick={() => setState(walk(state, step))}>
                  {`Avanzar ${step}`}
                </button>
              ))}
              <button
                className="button secondary"
                onClick={() => setState({ address: 0, size, stopped: false })}
              >
                Volver al 0
              </button>
            </div>
          </>
        }
      />
    </>
  );
};

export default StreetWalk;
