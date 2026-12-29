import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { STREET_VIEW, streetWalk } from '../../../scenes/play/street';
import Choice from '../Choice';
import SceneBench from '../SceneBench';

const SIZES = [16, 4096] as const;
const STEPS = [1, 10, 1000] as const;
const FIRST = 4090;
const LAST = 16383;

const StreetWalk = ({ cell }: { cell: 'casa' | 'casillero' }) => {
  const [address, setAddress] = useState(FIRST);
  const [size, setSize] = useState<number>(4096);
  const [ended, setEnded] = useState(false);
  const page = Math.floor(address / size);
  const place = address % size;
  const scene = useMemo(() => streetWalk(address, size), [address, size]);
  const name = cell === 'casa' ? `La casa ${address}` : `El casillero ${address}`;

  const walk = (step: number) => {
    setEnded(address + step > LAST);
    setAddress(Math.min(address + step, LAST));
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...STREET_VIEW}
        label="Una calle cortada en páginas iguales, y una persona que camina"
      />
      <SceneBench
        status={`${ended ? 'La calle termina acá. ' : ''}${name}: página ${page}, lugar ${place}.`}
        note="¿Qué pasa con el lugar cada vez que cambia la página?"
        actions={
          <>
            <Choice
              legend="Páginas de"
              options={SIZES.map((value) => ({ value, label: String(value) }))}
              value={size}
              onChange={setSize}
            />
            <div className="exercise-keys" role="group" aria-label="Caminar">
              {STEPS.map((step) => (
                <button key={step} className="button" onClick={() => walk(step)}>
                  {`Avanzar ${step}`}
                </button>
              ))}
              <button className="button secondary" onClick={() => walk(-address)}>
                Volver al 0
              </button>
            </div>
          </>
        }
      />
    </>
  );
};

export default StreetWalk;
