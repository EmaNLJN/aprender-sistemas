import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { SEATS_VIEW, bookedSeats } from '../../../scenes/play/lazy';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';

const PAGE = 4096;
const BOOKED = [0, 1, 2, 3, 4, 5] as const;
const CELLS = [10, 4095, 4096, 12000, 20000] as const;
const NOTHING_WRITTEN = 'El programa pidió la memoria, y todavía no escribió en ninguna casa.';

const BookedSeats = () => {
  const [spent, setSpent] = useState<readonly number[]>([]);
  const [story, setStory] = useState(NOTHING_WRITTEN);
  const scene = useMemo(() => bookedSeats(BOOKED.map((page) => spent.includes(page))), [spent]);

  const write = (cell: number) => {
    const page = Math.floor(cell / PAGE);
    const owned = spent.includes(page);
    const found = owned ? 'ya tenía marco.' : 'no tenía marco: el kernel le consigue uno.';
    if (!owned) setSpent([...spent, page]);
    setStory(`La casa ${cell} es de la página ${page}, que ${found}`);
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...SEATS_VIEW}
        label="Una tribuna con seis lugares reservados, uno por página"
      />
      <SceneBench
        status={story}
        note={`Pidió ${BOOKED.length} páginas, y ${spent.length === 0 ? 'no gasta ninguna' : `gasta ${spent.length}`}.`}
        actions={
          <>
            <div className="exercise-keys" role="group" aria-label="Escribir en la casa">
              <span className="exercise-legend" aria-hidden="true">
                Escribir en la casa
              </span>
              {CELLS.map((cell) => (
                <button key={cell} className="button small" onClick={() => write(cell)}>
                  {cell}
                </button>
              ))}
            </div>
            <button
              className="button secondary small"
              onClick={() => {
                setSpent([]);
                setStory(NOTHING_WRITTEN);
              }}
            >
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Páginas"
          columns={3}
          notes={BOOKED.map((page) => ({
            key: page,
            head: `página ${page}`,
            text: spent.includes(page) ? 'con marco' : 'anotada',
            tone: spent.includes(page) ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default BookedSeats;
