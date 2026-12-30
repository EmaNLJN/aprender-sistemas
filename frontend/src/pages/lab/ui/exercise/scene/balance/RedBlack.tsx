import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { PAINTED_VIEW, paintedSigns } from '../../../scenes/play/balance';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { SIGNS, judge } from './red-black';

const RedBlack = () => {
  const [red, setRed] = useState<readonly number[]>([]);
  const verdict = useMemo(() => judge(red), [red]);
  const scene = useMemo(() => paintedSigns(red), [red]);

  const paint = (sign: number) =>
    setRed(red.includes(sign) ? red.filter((other) => other !== sign) : [...red, sign]);

  return (
    <>
      <Miniature
        scene={scene}
        {...PAINTED_VIEW}
        label="Seis carteles, rojos o negros: del 1 salen el 2 y el 3; del 2, el 4 y el 5; del 4, el 6"
      />
      <SceneBench
        status={verdict.story}
        note="Del 1 salen el 2 y el 3; del 2, el 4 y el 5; del 4, sólo el 6. ¿Cuáles hay que pintar?"
        actions={
          <div className="exercise-choice" role="group" aria-label="Pintar de rojo">
            <span aria-hidden="true">Pintar de rojo el</span>
            {SIGNS.map((sign) => (
              <button
                key={sign}
                aria-label={`Cartel ${sign}`}
                aria-pressed={red.includes(sign)}
                onClick={() => paint(sign)}
              >
                {sign}
              </button>
            ))}
          </div>
        }
      >
        <Notebook
          label="El color de cada cartel"
          columns={6}
          narrow={3}
          notes={SIGNS.map((sign) => ({
            key: sign,
            head: String(sign),
            text: red.includes(sign) ? 'rojo' : 'negro',
            tone: red.includes(sign) ? 'off' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default RedBlack;
