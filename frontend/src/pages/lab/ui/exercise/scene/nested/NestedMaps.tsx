import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { NESTED_VIEW, nestedMaps } from '../../../scenes/play/nested';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_TRIP, choosePage, lookNext, type TwoLevelMap } from './nested-maps';

function foundText(real: number | null | undefined): string {
  if (real === undefined) return '?';
  return real === null ? 'falta' : `marco ${real}`;
}

const NestedMaps = ({ maps }: { maps: TwoLevelMap }) => {
  const [trip, setTrip] = useState(FIRST_TRIP);
  const { page, looked, found, story } = trip;
  const frame = looked === 0 ? null : maps.guest[page];
  const real = looked < 2 || frame === null ? null : maps.host[frame];
  const scene = useMemo(
    () => nestedMaps({ page, pages: maps.guest.length, frame, real }),
    [page, maps, frame, real],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...NESTED_VIEW}
        label="Tres terrazas: las páginas, los marcos de la invitada y los de la anfitriona"
      />
      <SceneBench
        status={story}
        note={maps.question}
        actions={
          <>
            <Choice
              legend="Página"
              options={maps.guest.map((_, value) => ({ value, label: String(value) }))}
              value={page}
              onChange={(next) => setTrip(choosePage(trip, next))}
            />
            <button className="button" onClick={() => setTrip(lookNext(maps, trip))}>
              Buscar en el mapa que sigue
            </button>
          </>
        }
      >
        <Notebook
          label="Dónde está de verdad"
          columns={maps.guest.length}
          notes={maps.guest.map((_, index) => ({
            key: index,
            head: `página ${index}`,
            text: foundText(found[index]),
            tone: found[index] === undefined ? undefined : found[index] === null ? 'off' : 'lit',
            current: index === page,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default NestedMaps;
