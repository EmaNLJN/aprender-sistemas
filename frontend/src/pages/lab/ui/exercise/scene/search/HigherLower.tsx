import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { HUNDRED_VIEW, hundredNumbers } from '../../../scenes/play/hundred';
import Choice from '../Choice';
import SceneBench from '../SceneBench';
import { tally } from '../tally';
import { SECRETS, say, startGame } from './higher-lower';

const QUESTION = '¿Cuántos se descartan con cada manera de adivinar?';

const HigherLower = () => {
  const [game, setGame] = useState(() => startGame(SECRETS[0]));
  const { secret, from, to, said, attempts, story } = game;
  const scene = useMemo(() => hundredNumbers({ from, to, said }), [from, to, said]);

  return (
    <>
      <Miniature
        scene={scene}
        {...HUNDRED_VIEW}
        label="Cien baldosas, una por número. Las que ya no pueden ser se hunden"
      />
      <SceneBench
        status={story}
        note={attempts === 0 ? QUESTION : `${tally(attempts, 'intento', 'intentos')}. ${QUESTION}`}
        actions={
          <>
            <button className="button" onClick={() => setGame(say(game, 'middle'))}>
              Decir el del medio
            </button>
            <button className="button secondary" onClick={() => setGame(say(game, 'first'))}>
              Decir el primero
            </button>
            <Choice
              legend="Secreto"
              options={SECRETS.map((value) => ({ value, label: String(value) }))}
              value={secret}
              onChange={(next) => setGame(startGame(next))}
            />
            <button className="button secondary small" onClick={() => setGame(startGame(secret))}>
              Empezar de nuevo
            </button>
          </>
        }
      />
    </>
  );
};

export default HigherLower;
