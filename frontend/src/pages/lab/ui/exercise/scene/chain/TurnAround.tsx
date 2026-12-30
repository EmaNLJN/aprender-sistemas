import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { CHAIN_VIEW, turnAround } from '../../../scenes/play/chain';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_CHAINS, chainText, isDone, passFirst, startFrom } from './turn-around';

const TurnAround = () => {
  const [chains, setChains] = useState(FIRST_CHAINS);
  const { origin, target, story } = chains;
  const done = isDone(chains);
  const scene = useMemo(() => turnAround(origin, target), [origin, target]);

  return (
    <>
      <Miniature
        scene={scene}
        {...CHAIN_VIEW}
        label="Dos vías: en la de atrás está origen, y en la de adelante, destino"
      />
      <SceneBench
        status={story}
        note="¿Dónde termina el que estaba primero?"
        actions={
          <button
            className="button"
            onClick={() => setChains(done ? startFrom(chains) : passFirst(chains))}
          >
            {done ? 'Darla vuelta otra vez' : 'Pasar el primero'}
          </button>
        }
      >
        <Notebook
          label="Cadenas"
          columns={1}
          inline
          notes={[
            { key: 'origen', head: 'origen', text: chainText(origin) },
            { key: 'destino', head: 'destino', text: chainText(target), tone: 'lit' },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default TurnAround;
