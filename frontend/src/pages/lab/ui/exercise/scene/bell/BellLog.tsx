import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { BELL_VIEW, bellLog } from '../../../scenes/play/bell';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { ORDERS, WORKING, finishOrder, isOver, ring } from './bell-log';

const BellLog = () => {
  const [state, setState] = useState(WORKING);
  const { doing, rings, log, story } = state;
  const scene = useMemo(() => bellLog({ orders: ORDERS, doing, rings }), [doing, rings]);
  const over = isOver(state);

  return (
    <>
      <Miniature
        scene={scene}
        {...BELL_VIEW}
        label="Un campanario, y las tres órdenes de un programa"
      />
      <SceneBench
        status={story}
        note={
          log.length === 0
            ? 'Acá va a quedar anotado todo lo que hace, en orden.'
            : 'Esto es todo lo que hizo, en orden.'
        }
        actions={
          <>
            <button className="button" onClick={() => setState(ring(state))}>
              Tocar el timbre
            </button>
            <button
              className="button"
              onClick={() => setState(over ? WORKING : finishOrder(state))}
            >
              {over ? 'Otra vez' : 'Seguir'}
            </button>
          </>
        }
      >
        <Notebook
          label="Lo que hizo"
          columns={4}
          notes={log.map((text, index) => ({
            // The log only grows at its end, so the place of a note is its identity.
            key: index,
            head: '',
            text,
            tone: text === 'atender' ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default BellLog;
