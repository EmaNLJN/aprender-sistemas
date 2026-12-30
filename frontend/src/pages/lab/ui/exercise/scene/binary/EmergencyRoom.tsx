import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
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
        label="Un árbol con las personas de la guardia: arriba de todo, el caso más urgente"
      />
      <SceneBench
        status={story}
        note="¿Hasta dónde sube cada una?"
        actions={
          <>
            <button className="button" onClick={() => setRoom(compare(room))}>
              Comparar con quien tiene arriba
            </button>
            <div className="exercise-choice" role="group" aria-label="Llega alguien">
              <span aria-hidden="true">Llega un</span>
              {URGENCIES.map((urgency) => (
                <button
                  key={urgency}
                  aria-label={`Llega un ${urgency}`}
                  onClick={() => setRoom(arrive(room, urgency))}
                >
                  {urgency}
                </button>
              ))}
            </div>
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
