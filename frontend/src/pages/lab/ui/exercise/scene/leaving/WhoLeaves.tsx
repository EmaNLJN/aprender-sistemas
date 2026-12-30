import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LEAVING_VIEW, whoLeaves } from '../../../scenes/play/leaving';
import KeyRow from '../KeyRow';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { tally } from '../tally';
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
  const count = `Usó ${used} de ${USES.length}. ${tally(trips, 'viaje', 'viajes')} al disco.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...LEAVING_VIEW}
        label="Tres cajones, uno por marco. La página que no tiene lugar espera adelante"
      />
      <SceneBench
        status={story}
        noteLines={2}
        note={used === 0 ? rule.question : `${count} ${rule.question}`}
        actions={
          <>
            <NextButton
              label="Usar la que sigue"
              over={over}
              onPress={() => setDay(over ? FIRST_USE : bringNext(rule, day))}
            />
            <KeyRow
              label="Sacar una página"
              legend="Sacar del marco"
              keys={PLACES}
              nameOf={(place) => `Sacar del marco ${place}`}
              onPress={(place) => setDay(takeOut(rule, day, place))}
            />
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
