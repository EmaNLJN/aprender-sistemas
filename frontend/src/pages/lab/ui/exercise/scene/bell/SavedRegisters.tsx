import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { BELL_VIEW, savedRegisters } from '../../../scenes/play/bell';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { RINGING, answerBell, goOn, putBack, writeDown } from './saved-registers';

const STEPS = [
  { name: 'Atender el timbre', take: answerBell },
  { name: 'Anotar los números', take: writeDown },
  { name: 'Volver a ponerlos', take: putBack },
] as const;

const SavedRegisters = () => {
  const [state, setState] = useState(RINGING);
  const { registers, sheet, answered, finished, story } = state;
  const scene = useMemo(
    () => savedRegisters({ registers, sheet, ringing: !answered }),
    [registers, sheet, answered],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...BELL_VIEW}
        label="Un campanario, cuatro registros y una ficha para anotar"
      />
      <SceneBench
        status={story}
        note="Podés hacerlo en el orden que quieras. ¿Qué pasa si te olvidás de un paso?"
        actions={
          <>
            {!finished &&
              STEPS.map(({ name, take }) => (
                <button key={name} className="button" onClick={() => setState(take(state))}>
                  {name}
                </button>
              ))}
            <button
              className="button secondary"
              onClick={() => setState(finished ? RINGING : goOn(state))}
            >
              {finished ? 'Otra vez' : 'Seguir con el programa'}
            </button>
          </>
        }
      >
        <Notebook
          label="Registros"
          columns={registers.length}
          notes={registers.map((value, index) => ({
            key: index,
            head: `r${index}`,
            text: String(value),
          }))}
        />
      </SceneBench>
    </>
  );
};

export default SavedRegisters;
