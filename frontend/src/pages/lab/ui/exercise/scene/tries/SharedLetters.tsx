import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { TRIES_VIEW, letterTree } from '../../../scenes/play/tries';
import KeyGroup from '../KeyGroup';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { EMPTY_TREE, WORDS, add, lettersOf, looseLetters } from './shared-letters';

const SharedLetters = () => {
  const [tree, setTree] = useState(EMPTY_TREE);
  const { words, story } = tree;
  const scene = useMemo(() => letterTree(words, ''), [words]);
  const count = `El árbol tiene ${counted(lettersOf(words), 'letra', 'letras')}. Sueltas, las palabras suman ${looseLetters(words)}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...TRIES_VIEW}
        label="Un árbol de letras: cada palabra se lee de arriba hacia abajo"
      />
      <SceneBench
        status={story}
        noteLines={2}
        note={`${count} ¿Con cuáles se ahorra más?`}
        actions={
          <>
            <KeyGroup legend="Guardar">
              {WORDS.map((word) => (
                <button
                  key={word}
                  className="button small"
                  onClick={() => setTree(add(tree, word))}
                >
                  {word}
                </button>
              ))}
            </KeyGroup>
            <button className="button secondary small" onClick={() => setTree(EMPTY_TREE)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Las palabras"
          columns={1}
          inline
          notes={[
            {
              key: 'guardadas',
              head: 'guardadas',
              text: words.length === 0 ? 'ninguna' : words.join(' '),
              tone: words.length === 0 ? undefined : 'lit',
            },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default SharedLetters;
