import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { DOORS_VIEW, sixteenDoors } from '../../../scenes/play/blocks';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { ACCOUNTS, divide, isReady, startAccount } from './sixteen-doors';

const SixteenDoors = () => {
  const [state, setState] = useState(() => startAccount(ACCOUNTS[0]));
  const { account, doors, divisions, story } = state;
  const ready = isReady(state);
  const scene = useMemo(() => sixteenDoors(doors, divisions), [doors, divisions]);

  return (
    <>
      <Miniature
        scene={scene}
        {...DOORS_VIEW}
        label="Tres pisos con dieciséis puertas cada uno, de la 0 a la 15"
      />
      <SceneBench
        status={story}
        note="¿Cuál se consigue primero, la primera puerta o la última?"
        actions={
          <>
            <button
              className="button"
              onClick={() => setState(ready ? startAccount(account) : divide(state))}
            >
              {ready ? 'Otra vez' : 'Dividir por 16'}
            </button>
            <Choice
              legend="Cuenta"
              options={ACCOUNTS.map((value) => ({ value, label: String(value) }))}
              value={account}
              onChange={(next) => setState(startAccount(next))}
            />
          </>
        }
      >
        <Notebook
          label="La puerta de cada piso"
          columns={3}
          notes={doors.map((door, floor) => {
            const found = floor >= doors.length - divisions;
            return {
              key: floor,
              head: `piso ${floor + 1}`,
              text: String(door),
              tone: found ? 'lit' : undefined,
            };
          })}
        />
      </SceneBench>
    </>
  );
};

export default SixteenDoors;
