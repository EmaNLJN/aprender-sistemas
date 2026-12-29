import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { FLOORS_VIEW, floorWalk } from '../../../scenes/play/floors';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import type { Building } from './floor-walk';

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
      <Miniature
        scene={scene}
        {...FLOORS_VIEW}
        label="Un edificio con una tabla de cuatro renglones en cada piso"
      />
      <SceneBench
        status={step === null ? 'La dirección entra por el primer piso.' : step.story}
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
            <button className="button" onClick={() => setLooked(over ? 0 : looked + 1)}>
              {over ? 'Otra vez' : 'Mirar el renglón'}
            </button>
          </>
        }
      >
        {step !== null && (
          <Notebook
            label={step.table}
            columns={4}
            narrow={2}
            notes={step.cells.map(({ name, text }, cell) => ({
              key: name,
              head: name,
              text,
              tone: cell === step.chosen ? (text === '0' ? 'off' : 'lit') : undefined,
              current: cell === step.chosen,
            }))}
          />
        )}
      </SceneBench>
    </>
  );
};

export default FloorWalk;
