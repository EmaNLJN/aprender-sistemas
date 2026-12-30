import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { MOBILE_VIEW, hangingMobile } from '../../../scenes/play/balance';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_MOBILE, RODS, heightOf, toggle } from './mobile';

const EVERY_ROD = [1, ...RODS.map(({ rod }) => rod)];

const Mobile = () => {
  const [mobile, setMobile] = useState(FIRST_MOBILE);
  const { hung, story } = mobile;
  const scene = useMemo(() => hangingMobile(hung), [hung]);

  return (
    <>
      <Miniature
        scene={scene}
        {...MOBILE_VIEW}
        label="Un móvil que cuelga del techo: de cada varilla pueden colgar otras dos"
      />
      <SceneBench
        status={story}
        note="De la 1 cuelgan la 2 y la 3; de la 2, la 4 y la 5; de la 4, la 6; de la 3, la 7. ¿Qué hay que colgar para que la 1 mida 4?"
        actions={
          <div className="exercise-choice" role="group" aria-label="Colgar o descolgar">
            <span aria-hidden="true">Colgar la</span>
            {RODS.map((rod) => (
              <button
                key={rod.rod}
                aria-label={`Varilla ${rod.rod}`}
                aria-pressed={hung.includes(rod.rod)}
                onClick={() => setMobile(toggle(mobile, rod))}
              >
                {rod.rod}
              </button>
            ))}
          </div>
        }
      >
        <Notebook
          label="La altura de cada varilla"
          columns={7}
          narrow={4}
          notes={EVERY_ROD.map((rod) => ({
            key: rod,
            head: String(rod),
            text: hung.includes(rod) ? String(heightOf(hung, rod)) : '–',
            tone: hung.includes(rod) ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default Mobile;
