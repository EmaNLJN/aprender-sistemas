import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { BASEMENT_VIEW, readAhead } from '../../../scenes/play/lazy';
import Choice from '../Choice';
import KeyGroup from '../KeyGroup';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { tally } from '../tally';
import { FILE, FIRST_DAY, askForPage } from './read-ahead';

const AHEAD = [1, 2, 5] as const;

const ReadAhead = () => {
  const [ahead, setAhead] = useState<number>(2);
  const [day, setDay] = useState(FIRST_DAY);
  const { brought, trips, story } = day;
  const scene = useMemo(() => readAhead(FILE.map((page) => brought.includes(page))), [brought]);
  const question = '¿Siempre conviene traer de a muchas?';
  const count = `${tally(trips, 'viaje', 'viajes')}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...BASEMENT_VIEW}
        label="Una biblioteca: arriba, las páginas que ya llegaron; abajo, en el sótano, las demás"
      />
      <SceneBench
        status={story}
        noteLines={2}
        note={trips === 0 ? question : `${count} ${question}`}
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
            <KeyGroup legend="Usar la página">
              {FILE.map((page) => (
                <button
                  key={page}
                  className="button small"
                  onClick={() => setDay(askForPage(day, page, ahead))}
                >
                  {page}
                </button>
              ))}
            </KeyGroup>
            <button className="button secondary small" onClick={() => setDay(FIRST_DAY)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Dónde está cada página"
          columns={5}
          notes={FILE.map((page) => ({
            key: page,
            head: String(page),
            text: brought.includes(page) ? 'llegó' : 'disco',
            tone: brought.includes(page) ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default ReadAhead;
