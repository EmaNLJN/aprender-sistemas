import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { BASEMENT_VIEW, readAhead } from '../../../scenes/play/lazy';
import Choice from '../Choice';
import SceneBench from '../SceneBench';
import { FILE, FIRST_DAY, askForPage } from './read-ahead';

const AHEAD = [1, 2, 4] as const;

const ReadAhead = () => {
  const [ahead, setAhead] = useState<number>(4);
  const [day, setDay] = useState(FIRST_DAY);
  const { brought, trips, story } = day;
  const scene = useMemo(() => readAhead(FILE.map((page) => brought.includes(page))), [brought]);
  const count = trips === 1 ? 'Va 1 viaje.' : `Van ${trips} viajes.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...BASEMENT_VIEW}
        label="Una biblioteca: arriba, las páginas que ya llegaron; abajo, en el sótano, las demás"
      />
      <SceneBench
        status={story}
        note={trips === 0 ? '¿Siempre conviene traer de a muchas?' : count}
        actions={
          <>
            <Choice
              legend="Se traen"
              options={AHEAD.map((value) => ({ value, label: `de a ${value}` }))}
              value={ahead}
              onChange={(next) => {
                setAhead(next);
                setDay(FIRST_DAY);
              }}
            />
            <div className="exercise-keys" role="group" aria-label="Usar la página">
              <span className="exercise-legend" aria-hidden="true">
                Usar la página
              </span>
              {FILE.map((page) => (
                <button
                  key={page}
                  className="button small"
                  onClick={() => setDay(askForPage(day, page, ahead))}
                >
                  {page}
                </button>
              ))}
            </div>
          </>
        }
      />
    </>
  );
};

export default ReadAhead;
