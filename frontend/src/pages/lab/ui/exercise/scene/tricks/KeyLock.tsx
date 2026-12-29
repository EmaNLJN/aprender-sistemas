import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { ROWS_VIEW, cableRows } from '../../../scenes/play/tricks';
import CableRow from '../CableRow';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { WEIGHTS, isLit } from '../cables';

const MESSAGE = 72;
const KEY = 20;

const KeyLock = () => {
  const [message, setMessage] = useState(MESSAGE);
  const [key, setKey] = useState(KEY);
  const [story, setStory] = useState(`El mensaje es ${MESSAGE}, y la llave, ${KEY}.`);
  const scene = useMemo(() => cableRows(message, key), [message, key]);

  const lock = () => {
    const locked = message ^ key;
    setMessage(locked);
    setStory(`El ${message} pasó por la llave ${key}, y quedó ${locked}.`);
  };
  const change = (weight: number) => {
    const next = key ^ weight;
    setKey(next);
    setStory(`La llave ahora es ${next}. El mensaje sigue en ${message}.`);
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...ROWS_VIEW}
        label="Dos filas de ocho cables: la del mensaje y la de la llave"
      />
      <SceneBench
        status={story}
        note="¿Y si lo pasás otra vez?"
        actions={
          <>
            <CableRow label="Llave" number={key} owner=" de la llave" onFlip={change} />
            <button className="button" onClick={lock}>
              Pasar por la llave
            </button>
          </>
        }
      >
        <p className="exercise-legend" aria-hidden="true">
          Mensaje
        </p>
        <Notebook
          label="Mensaje"
          columns={8}
          notes={WEIGHTS.map((weight) => ({
            key: weight,
            head: String(weight),
            text: isLit(message, weight) ? '1' : '0',
            tone: isLit(message, weight) ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default KeyLock;
