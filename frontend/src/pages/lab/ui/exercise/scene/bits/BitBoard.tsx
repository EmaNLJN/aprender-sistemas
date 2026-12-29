import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { BOARD_VIEW, bitBoard } from '../../../scenes/play/bits';
import CableRow from '../CableRow';
import SceneBench from '../SceneBench';
import { FIRST_BOARD, flip, shift } from './bit-board';

const BitBoard = ({ question }: { question: string }) => {
  const [state, setState] = useState(FIRST_BOARD);
  const scene = useMemo(() => bitBoard(state.number), [state.number]);

  return (
    <>
      <Miniature scene={scene} {...BOARD_VIEW} label="Ocho faroles en fila, uno por cable" />
      <SceneBench
        status={state.story}
        note={question}
        actions={
          <>
            <CableRow
              label="Cables"
              number={state.number}
              onFlip={(weight) => setState(flip(state, weight))}
            />
            <button className="button" onClick={() => setState(shift(state, 'left'))}>
              Correr a la izquierda
            </button>
            <button className="button" onClick={() => setState(shift(state, 'right'))}>
              Correr a la derecha
            </button>
          </>
        }
      />
    </>
  );
};

export default BitBoard;
