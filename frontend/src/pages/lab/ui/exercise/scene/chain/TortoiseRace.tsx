import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { CHAIN_VIEW, tortoiseRace } from '../../../scenes/play/chain';
import Choice from '../Choice';
import NextButton from '../NextButton';
import SceneBench from '../SceneBench';
import { tally } from '../tally';
import { startRace, step } from './tortoise-race';

// A 0 stands for «no song»: a choice needs a value.
const LISTS = [
  { value: 0, label: 'ninguna' },
  { value: 3, label: 'la 3' },
  { value: 1, label: 'la 1' },
];
const QUESTION = '¿Se van a encontrar?';

const TortoiseRace = () => {
  const [race, setRace] = useState(() => startRace(null));
  const { back, tortoise, hare, steps, over, story } = race;
  const scene = useMemo(() => tortoiseRace({ back, tortoise, hare }), [back, tortoise, hare]);
  const count = `${tally(steps, 'paso', 'pasos')}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...CHAIN_VIEW}
        label="Una pista con seis canciones en fila, y una tortuga y una liebre que la recorren"
      />
      <SceneBench
        status={story}
        noteLines={2}
        note={steps === 0 ? QUESTION : over ? count : `${count} ${QUESTION}`}
        actions={
          <>
            <NextButton
              label="Dar un paso"
              over={over}
              onPress={() => setRace(over ? startRace(back) : step(race))}
            />
            <Choice
              legend="Después de la 6 viene"
              options={LISTS}
              value={back ?? 0}
              onChange={(song) => setRace(startRace(song === 0 ? null : song))}
            />
          </>
        }
      />
    </>
  );
};

export default TortoiseRace;
