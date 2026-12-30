import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { FLOORS_VIEW, coinFloors } from '../../../scenes/play/express';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_TOSS, FLOORS, toss } from './coin-floors';

const EVERY_FLOOR = Array.from({ length: FLOORS }, (_, index) => index);

const CoinFloors = () => {
  const [tossing, setTossing] = useState(FIRST_TOSS);
  const { floors, ways, story } = tossing;
  const scene = useMemo(() => coinFloors(floors, ways), [floors, ways]);

  return (
    <>
      <Miniature
        scene={scene}
        {...FLOORS_VIEW}
        label="Un edificio de seis pisos. En cada uno, una puerta por cada camino que llega, y a lo sumo cinco"
      />
      <SceneBench
        status={story}
        note="Con una moneda de verdad, ¿a cuántos pisos llegaría el ascensor 2?"
        actions={
          <>
            <button className="button" onClick={() => setTossing(toss(tossing, true))}>
              Cara
            </button>
            <button className="button" onClick={() => setTossing(toss(tossing, false))}>
              Ceca
            </button>
            <button className="button secondary small" onClick={() => setTossing(FIRST_TOSS)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Cuántos caminos llegan a cada piso"
          columns={6}
          narrow={3}
          notes={EVERY_FLOOR.map((index) => ({
            key: index,
            head: `piso ${index + 1}`,
            text: index < floors.length ? String(floors[index]) : '–',
            tone: index < floors.length ? 'lit' : undefined,
            current: index === floors.length,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default CoinFloors;
