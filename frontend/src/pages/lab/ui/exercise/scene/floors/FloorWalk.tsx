import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { FLOORS_VIEW, floorWalk } from '../../../scenes/play/floors';
import Choice from '../Choice';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import type { Building } from './floor-walk';

const WAITING = 'La dirección entra por el primer piso. Sus dos primeros cables eligen el renglón.';

const FloorWalk = ({ building }: { building: Building }) => {
  const [address, setAddress] = useState(building.addresses[0].bits);
  const [looked, setLooked] = useState(0);
  const steps = useMemo(() => building.walk(address), [building, address]);
  const step = looked === 0 ? null : steps[looked - 1];
  const over = looked === steps.length;
  const chosen = useMemo(
    () =>
      steps.slice(0, looked).map(({ chosen: cell, cells }) => ({ cell, text: cells[cell].text })),
    [steps, looked],
  );
  const scene = useMemo(() => floorWalk(chosen, building.floors), [chosen, building]);

  return (
    <>
      <Miniature scene={scene} {...FLOORS_VIEW} label={building.picture} />
      <SceneBench
        status={step === null ? WAITING : step.story}
        note={building.question}
        actions={
          <>
            <Choice
              legend="Dirección"
              options={building.addresses.map(({ bits, label }) => ({ value: bits, label }))}
              value={address}
              onChange={(next) => {
                setAddress(next);
                setLooked(0);
              }}
            />
            <NextButton
              label="Mirar el renglón"
              over={over}
              onPress={() => setLooked(over ? 0 : looked + 1)}
            />
          </>
        }
      >
        <Notebook
          label={(step ?? steps[0]).table}
          columns={4}
          narrow={2}
          notes={(step ?? steps[0]).cells.map(({ name, text }, cell) => {
            const chosenHere = cell === step?.chosen;
            return {
              key: name,
              head: name,
              text: step === null ? '–' : text,
              tone: !chosenHere ? undefined : text === '0' ? 'off' : 'lit',
              current: chosenHere,
            };
          })}
        />
      </SceneBench>
    </>
  );
};

export default FloorWalk;
