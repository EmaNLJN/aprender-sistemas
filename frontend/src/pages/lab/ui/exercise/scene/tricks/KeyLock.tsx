import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { ROWS_VIEW, cableRows } from '../../../scenes/play/tricks';
import CableNotebook from '../CableNotebook';
import CableRow from '../CableRow';
import SceneBench from '../SceneBench';
import { FIRST_LOCK, changeKey, passThroughKey } from './key-lock';

const KeyLock = () => {
  const [state, setState] = useState(FIRST_LOCK);
  const { message, key, story } = state;
  const scene = useMemo(() => cableRows(message, key), [message, key]);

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
            <CableRow
              label="Llave"
              number={key}
              owner=" de la llave"
              onFlip={(weight) => setState(changeKey(state, weight))}
            />
            <button className="button" onClick={() => setState(passThroughKey(state))}>
              Pasar por la llave
            </button>
          </>
        }
      >
        <CableNotebook label="Mensaje" number={message} />
      </SceneBench>
    </>
  );
};

export default KeyLock;
