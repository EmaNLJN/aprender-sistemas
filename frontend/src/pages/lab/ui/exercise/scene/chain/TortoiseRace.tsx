import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { CHAIN_VIEW, tortoiseRace } from '../../../scenes/play/chain';
import Choice from '../Choice';
import SceneBench from '../SceneBench';
import { startRace, step } from './tortoise-race';

// A 0 stands for «no song»: a choice needs a value.
const LISTS = [
  { value: 0, label: 'a ninguna' },
  { value: 4, label: 'a la 4' },
  { value: 1, label: 'a la 1' },
];
const QUESTION = '¿Se van a encontrar?';

const TortoiseRace = () => {
  const [race, setRace] = useState(() => startRace(null));
  const { back, tortoise, hare, steps, over, story } = race;
  const scene = useMemo(() => tortoiseRace({ back, tortoise, hare }), [back, tortoise, hare]);
  const count = `${steps === 1 ? 'Va' : 'Van'} ${counted(steps, 'paso', 'pasos')}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...CHAIN_VIEW}
        label="Una pista con seis canciones en fila, y una tortuga y una liebre que la recorren"
      />
      <SceneBench
        status={story}
        note={steps === 0 ? QUESTION : over ? count : `${count} ${QUESTION}`}
        actions={
          <>
            <Choice
              legend="La 6 lleva"
              options={LISTS}
              value={back ?? 0}
              onChange={(song) => setRace(startRace(song === 0 ? null : song))}
            />
            <button className="button" onClick={() => setRace(over ? startRace(back) : step(race))}>
              {over ? 'Otra vez' : 'Dar un paso'}
            </button>
          </>
        }
      />
    </>
  );
};

export default TortoiseRace;
