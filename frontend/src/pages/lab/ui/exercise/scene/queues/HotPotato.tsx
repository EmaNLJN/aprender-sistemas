import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { QUEUES_VIEW, hotPotato } from '../../../scenes/play/queues';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { startRound, step } from './hot-potato';

const PASSES = [
  { value: 1, label: 'uno' },
  { value: 2, label: 'dos' },
  { value: 3, label: 'tres' },
];

const HotPotato = () => {
  const [round, setRound] = useState(() => startRound(2));
  const { passes, passed, line, over, story } = round;
  const scene = useMemo(() => hotPotato(line), [line]);

  return (
    <>
      <Miniature
        scene={scene}
        {...QUEUES_VIEW}
        label="Una ronda de cinco personas, y una papa que pasa de mano en mano"
      />
      <SceneBench
        status={story}
        note="¿Quién gana con cada cantidad de pases?"
        actions={
          <>
            <button
              className="button"
              onClick={() => setRound(over ? startRound(passes) : step(round))}
            >
              {over ? 'Otra vez' : 'Seguir'}
            </button>
            <Choice
              legend="Pases por vuelta"
              options={PASSES}
              value={passes}
              onChange={(next) => setRound(startRound(next))}
            />
          </>
        }
      >
        <Notebook
          label="La ronda"
          columns={1}
          inline
          notes={[
            { key: 'fila', head: 'en la fila', text: line.join(' '), tone: 'lit' },
            { key: 'pases', head: 'pases', text: `${passed} de ${passes}` },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default HotPotato;
