import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { TRIES_VIEW, letterTree } from '../../../scenes/play/tries';
import KeyGroup from '../KeyGroup';
import SceneBench from '../SceneBench';
import { KEYS, NOTHING_TYPED, PRODUCTS, erase, type } from './suggestions';

const Suggestions = () => {
  const [typing, setTyping] = useState(NOTHING_TYPED);
  const { typed, story } = typing;
  const scene = useMemo(() => letterTree(PRODUCTS, typed), [typed]);

  return (
    <>
      <Miniature
        scene={scene}
        {...TRIES_VIEW}
        label="Un árbol de letras con cinco productos. Lo que ya se escribió está iluminado"
      />
      <SceneBench
        status={story}
        note={`Escrito: ${typed === '' ? 'nada' : typed}. ¿Cuántos quedan con cada letra?`}
        actions={
          <>
            <KeyGroup legend="Escribir">
              {KEYS.map((letter) => (
                <button
                  key={letter}
                  className="button small"
                  onClick={() => setTyping(type(typing, letter))}
                >
                  {letter}
                </button>
              ))}
            </KeyGroup>
            <button className="button secondary small" onClick={() => setTyping(erase(typing))}>
              borrar
            </button>
          </>
        }
      />
    </>
  );
};

export default Suggestions;
