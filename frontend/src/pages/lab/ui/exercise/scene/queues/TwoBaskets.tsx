import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { QUEUES_VIEW, twoBaskets } from '../../../scenes/play/queues';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { tally } from '../tally';
import { FIRST_LAUNDRY, arrive, wash } from './two-baskets';

const QUESTION = '¿Cuántas veces se muda cada prenda?';

const listOf = (clothes: readonly string[], none: string) =>
  clothes.length === 0 ? none : clothes.join(' ');

const TwoBaskets = () => {
  const [laundry, setLaundry] = useState(FIRST_LAUNDRY);
  const { arrivals, departures, washed, moves, story } = laundry;
  const scene = useMemo(
    () => twoBaskets(arrivals, departures, washed),
    [arrivals, departures, washed],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...QUEUES_VIEW}
        label="Dos canastos de ropa, entrada y salida, y una soga con lo que ya se lavó"
      />
      <SceneBench
        status={story}
        note={moves === 0 ? QUESTION : `${tally(moves, 'mudanza', 'mudanzas')}. ${QUESTION}`}
        actions={
          <>
            <button className="button" onClick={() => setLaundry(arrive(laundry))}>
              Llega ropa
            </button>
            <button className="button" onClick={() => setLaundry(wash(laundry))}>
              Lavar
            </button>
            <button className="button secondary small" onClick={() => setLaundry(FIRST_LAUNDRY)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Los canastos, de abajo hacia arriba"
          columns={1}
          inline
          notes={[
            { key: 'entrada', head: 'entrada', text: listOf(arrivals, 'vacío') },
            { key: 'salida', head: 'salida', text: listOf(departures, 'vacío') },
            { key: 'lavadas', head: 'lavadas', text: listOf(washed, 'ninguna'), tone: 'lit' },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default TwoBaskets;
