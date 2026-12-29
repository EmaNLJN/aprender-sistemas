import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LEAVING_VIEW, whoLeaves } from '../../../scenes/play/leaving';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_USE, ROOM, USES, bringNext, isOver, takeOut, type LeavingRule } from './who-leaves';

const PLACES = Array.from({ length: ROOM }, (_, place) => place);

const WhoLeaves = ({ rule }: { rule: LeavingRule }) => {
  const [day, setDay] = useState(FIRST_USE);
  const { frames, used, trips, waiting, story } = day;
  const over = isOver(day);
  const pages = useMemo(() => PLACES.map((place) => frames[place]?.page ?? null), [frames]);
  const scene = useMemo(
    () => whoLeaves(pages, waiting ? USES[used] : null),
    [pages, waiting, used],
  );
  const count = `Usó ${used} de ${USES.length}. ${trips === 1 ? 'Va' : 'Van'} ${counted(trips, 'viaje', 'viajes')} al disco.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...LEAVING_VIEW}
        label="Tres cajones, uno por marco. La página que no tiene lugar espera adelante"
      />
      <SceneBench
        status={story}
        note={used === 0 ? rule.question : `${count} ${rule.question}`}
        actions={
          <>
            <button
              className="button"
              onClick={() => setDay(over ? FIRST_USE : bringNext(rule, day))}
            >
              {over ? 'Otra vez' : 'Usar la que sigue'}
            </button>
            <div className="exercise-choice" role="group" aria-label="Sacar una página">
              <span aria-hidden="true">Sacar del marco</span>
              {PLACES.map((place) => (
                <button
                  key={place}
                  aria-label={`Sacar del marco ${place}`}
                  onClick={() => setDay(takeOut(rule, day, place))}
                >
                  {place}
                </button>
              ))}
            </div>
          </>
        }
      >
        <Notebook
          label="Marcos"
          columns={ROOM}
          notes={PLACES.map((place) => {
            const frame = frames[place];
            const when = rule.showsFuture ? '' : `, hora\u00a0${frame?.lastUse + 1}`;
            return {
              key: place,
              head: `marco ${place}`,
              text: frame === undefined ? 'vacío' : `la ${frame.page}${when}`,
              tone: frame === undefined ? undefined : 'lit',
            };
          })}
        />
        {rule.showsFuture && (
          <p className="exercise-bench-code">
            {over ? 'No viene nada más.' : `Lo que viene: ${USES.slice(used).join(', ')}.`}
          </p>
        )}
      </SceneBench>
    </>
  );
};

export default WhoLeaves;
