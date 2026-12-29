import { useMemo, useState } from 'react';
import { Miniature, project } from '../../../../../../shared/ui/miniature';
import { BENCH_VIEW, LAMP_SPOT, gateBench, switchSpot } from '../../../scenes/play/gates';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { EVERY_PAIR, nand, samePair, type BenchWords, type Wires } from './nand-bench';

const SWITCHES = [0, 1] as const;
const LETTERS = ['a', 'b'] as const;
const FINGER = 74;

function flip([a, b]: Wires, index: 0 | 1): Wires {
  return index === 0 ? [!a, b] : [a, !b];
}

const NandBench = ({ words }: { words: BenchWords }) => {
  const [wires, setWires] = useState<Wires>([false, false]);
  const [tried, setTried] = useState<readonly Wires[]>([]);
  // Nothing is lit until somebody touches it: the answer has to be discovered.
  const touched = tried.length > 0;
  const lit = touched && nand(wires);
  const scene = useMemo(() => gateBench(wires, lit), [wires, lit]);
  const [lampX, lampY] = project(BENCH_VIEW, LAMP_SPOT);
  const write = (on: boolean) => (on ? words.on : words.off);

  const touch = (index: 0 | 1) => {
    const next = flip(wires, index);
    setWires(next);
    if (!tried.some((pair) => samePair(pair, next))) setTried([...tried, next]);
  };

  const notes = EVERY_PAIR.map((pair) => {
    const known = tried.some((other) => samePair(other, pair));
    return {
      key: pair.join(),
      head: (
        <>
          <span className="exercise-notebook-pair" aria-hidden="true">
            <i data-on={pair[0]} />
            <i data-on={pair[1]} />
          </span>
          <span className="sr-only">{`${write(pair[0])}, ${write(pair[1])}`}</span>
        </>
      ),
      text: known ? write(nand(pair)) : '?',
      tone: known && nand(pair) ? ('lit' as const) : undefined,
      current: touched && samePair(pair, wires),
    };
  });

  return (
    <>
      <Miniature
        scene={scene}
        {...BENCH_VIEW}
        label="Dos entradas conectadas a una pieza, y la pieza a una lámpara"
      >
        <circle
          className={`exercise-glow ${lit ? 'exercise-glow-on' : ''}`}
          cx={lampX}
          cy={lampY - 8}
          r={70}
        />
        {SWITCHES.map((index) => {
          const [x, y] = project(BENCH_VIEW, switchSpot(index));
          return (
            <rect
              key={index}
              className="exercise-touch"
              x={x - FINGER / 2}
              y={y - FINGER / 2}
              width={FINGER}
              height={FINGER * 1.3}
              onClick={() => touch(index)}
            />
          );
        })}
      </Miniature>
      <SceneBench
        status={
          touched
            ? `${words.piece}(${write(wires[0])}, ${write(wires[1])}) → ${write(lit)}`
            : 'Mové una entrada, y mirá la lámpara.'
        }
        mono={touched}
        actions={SWITCHES.map((index) => (
          <button
            key={index}
            className="exercise-switch"
            role="switch"
            aria-checked={wires[index]}
            aria-label={`Entrada ${LETTERS[index]}`}
            onClick={() => touch(index)}
          >
            <span aria-hidden="true">{LETTERS[index]}</span>
            <i aria-hidden="true" />
          </button>
        ))}
        note={
          tried.length < EVERY_PAIR.length
            ? `Probaste ${tried.length} de ${EVERY_PAIR.length}.`
            : 'Ya probaste las cuatro. ¿En cuál se apaga?'
        }
      >
        <Notebook label="Lo que probaste" notes={notes} columns={4} />
      </SceneBench>
    </>
  );
};

export default NandBench;
