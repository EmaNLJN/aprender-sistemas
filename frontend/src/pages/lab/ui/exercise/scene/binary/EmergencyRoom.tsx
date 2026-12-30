import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
import KeyRow from '../KeyRow';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_ROOM, URGENCIES, arrive, compare } from './emergency-room';

const EmergencyRoom = () => {
  const [room, setRoom] = useState(FIRST_ROOM);
  const { places, climbing, story } = room;
  const scene = useMemo(
    () => listTree(places.map(String), climbing === null ? [] : [climbing]),
    [places, climbing],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...LIST_TREE_VIEW}
        label="Un árbol con las personas de la guardia, cada una con la urgencia de su caso"
      />
      <SceneBench
        status={story}
        note="¿Hasta dónde sube cada una?"
        actions={
          <>
            <button className="button" onClick={() => setRoom(compare(room))}>
              Comparar con quien tiene arriba
            </button>
            <KeyRow
              label="Llega alguien"
              legend="Llega un"
              keys={URGENCIES}
              nameOf={(urgency) => `Llega un ${urgency}`}
              onPress={(urgency) => setRoom(arrive(room, urgency))}
            />
            <button className="button secondary small" onClick={() => setRoom(FIRST_ROOM)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="La lista, por lugar"
          columns={7}
          narrow={4}
          notes={places.map((urgency, place) => ({
            key: place,
            head: String(place),
            text: String(urgency),
            tone: place === climbing ? 'lit' : undefined,
            current: place === climbing,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default EmergencyRoom;
