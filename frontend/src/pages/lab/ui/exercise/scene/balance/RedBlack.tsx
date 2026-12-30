import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { PAINTED_VIEW, paintedSigns } from '../../../scenes/play/balance';
import KeyRow from '../KeyRow';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { SIGNS, judge } from './red-black';

const RedBlack = () => {
  const [red, setRed] = useState<readonly number[]>([]);
  const [done, setDone] = useState('Los seis son negros.');
  const verdict = useMemo(() => judge(red), [red]);
  const scene = useMemo(() => paintedSigns(red), [red]);

  const paint = (sign: number) => {
    const wasRed = red.includes(sign);
    setRed(wasRed ? red.filter((other) => other !== sign) : [...red, sign]);
    setDone(`Pintaste el ${sign} de ${wasRed ? 'negro' : 'rojo'}.`);
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...PAINTED_VIEW}
        label="Seis carteles, rojos o negros: del 1 salen el 2 y el 3; del 2, el 4 y el 5; del 4, el 6"
      />
      <SceneBench
        status={`${done} ${verdict.story}`}
        lines={3}
        note="Del 1 salen el 2 y el 3; del 2, el 4 y el 5; del 4, sólo el 6. ¿Cuáles hay que pintar?"
        actions={
          <KeyRow
            label="Pintar de rojo"
            legend="Pintar de rojo el"
            keys={SIGNS}
            nameOf={(sign) => `Cartel ${sign}`}
            pressed={red}
            onPress={paint}
          />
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
