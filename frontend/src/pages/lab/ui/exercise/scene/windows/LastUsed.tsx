import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { DESK_VIEW, deskOfWindows } from '../../../scenes/play/windows';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_DESK, WINDOWS, bringForward } from './last-used';

const LastUsed = () => {
  const [desk, setDesk] = useState(FIRST_DESK);
  const { order, story } = desk;
  const scene = useMemo(() => deskOfWindows(order), [order]);

  return (
    <>
      <Miniature
        scene={scene}
        {...DESK_VIEW}
        label="Cinco ventanas paradas una atrás de la otra, con la primera adelante"
      />
      <SceneBench
        status={story}
        note="¿Y si hubiera quinientas ventanas?"
        actions={
          <div className="exercise-choice" role="group" aria-label="Usar una ventana">
            <span aria-hidden="true">Usar la</span>
            {WINDOWS.map((number) => (
              <button
                key={number}
                aria-label={`Usar la ${number}`}
                onClick={() => setDesk(bringForward(desk, number))}
              >
                {number}
              </button>
            ))}
          </div>
        }
      >
        <Notebook
          label="El escritorio"
          columns={1}
          inline
          notes={[
            { key: 'primera', head: 'Primera', text: String(order[0]) },
            { key: 'orden', head: 'en orden', text: order.join(' '), tone: 'lit' },
            { key: 'ultima', head: 'Ultima', text: String(order[order.length - 1]) },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default LastUsed;
