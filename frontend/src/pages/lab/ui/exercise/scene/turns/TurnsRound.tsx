import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { ROUND_VIEW, turnsRound } from '../../../scenes/play/turns';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_ROUND, arrive, askFor, tick, type RoundWords } from './turns-round';

const TONES = { corriendo: 'lit', esperando: 'off', listo: undefined } as const;

const TurnsRound = ({ words }: { words: RoundWords }) => {
  const [state, setState] = useState(FIRST_ROUND);
  const { programs, story } = state;
  const scene = useMemo(() => turnsRound(programs), [programs]);

  return (
    <>
      <Miniature
        scene={scene}
        {...ROUND_VIEW}
        label="Cuatro programas en ronda alrededor de un solo procesador, y un reloj"
      />
      <SceneBench
        status={story}
        note={`¿Qué pasa si los cuatro esperan ${words.one}?`}
        actions={
          <>
            <button className="button" onClick={() => setState(tick(state))}>
              Suena el reloj
            </button>
            <button className="button" onClick={() => setState(askFor(words, state))}>
              {`El que corre pide ${words.one}`}
            </button>
            <button className="button" onClick={() => setState(arrive(words, state))}>
              {`Llega ${words.one}`}
            </button>
          </>
        }
      >
        <Notebook
          label="Programas"
          columns={4}
          narrow={2}
          notes={programs.map((program, index) => ({
            key: index,
            head: String(index),
            text: program,
            tone: TONES[program],
            current: program === 'corriendo',
          }))}
        />
      </SceneBench>
    </>
  );
};

export default TurnsRound;
