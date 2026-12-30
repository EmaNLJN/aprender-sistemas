import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { MACHINE_VIEW, stepMachine } from '../../../scenes/play/machine';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { nextOrder, obey, startOf, type Machine } from './step-machine';

const StepMachine = ({ machine }: { machine: Machine }) => {
  const [state, setState] = useState(() => startOf(machine));
  const scene = useMemo(
    () => stepMachine({ ...state, names: machine.registerNames }),
    [state, machine],
  );
  const { memory, registers, place, stopped } = state;

  return (
    <>
      <Miniature scene={scene} {...MACHINE_VIEW} label={machine.picture} />
      <SceneBench
        status={state.story}
        note={stopped ? undefined : nextOrder(machine, state)}
        actions={
          <NextButton
            label="Hacer la orden"
            over={stopped}
            onPress={() => setState(stopped ? startOf(machine) : obey(machine, state))}
          />
        }
      >
        <Notebook
          label="Registros"
          columns={registers.length}
          inline
          notes={registers.map((value, index) => ({
            key: index,
            head: machine.registerNames[index],
            text: String(value),
          }))}
        />
        <Notebook
          label="Memoria"
          columns={memory.length}
          notes={memory.map((value, cell) => ({
            key: cell,
            head: String(cell),
            text: String(value),
            tone: cell === place && !stopped ? 'lit' : undefined,
            current: cell === place,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default StepMachine;
