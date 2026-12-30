import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { WORD_TREE_VIEW, wordTree } from '../../../scenes/play/list-tree';
import Choice from '../Choice';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FOLDERS, isOver, openTop, startWalk, type Side } from './open-folders';

const SIDES: readonly { value: Side; label: string }[] = [
  { value: 'izquierda', label: 'la izquierda' },
  { value: 'derecha', label: 'la derecha' },
];

const namesOf = (places: readonly number[]) =>
  places.length === 0 ? 'ninguna' : places.map((place) => FOLDERS[place]).join(' ');

// The stack keeps places, as in the exercise: the name only says whose they are.
const stackOf = (places: readonly number[]) =>
  places.length === 0 ? 'vacía' : places.map((place) => `${place} ${FOLDERS[place]}`).join(', ');

const OpenFolders = () => {
  const [walk, setWalk] = useState(() => startWalk('izquierda'));
  const { notedFirst, stack, opened, story } = walk;
  const over = isOver(walk);
  const scene = useMemo(() => wordTree(FOLDERS, opened), [opened]);

  return (
    <>
      <Miniature
        scene={scene}
        {...WORD_TREE_VIEW}
        label="Un árbol de carpetas. En viaje están hotel, a la izquierda, y fotos; en hotel, mapa, a la izquierda, y llaves; en fotos, playa"
      />
      <SceneBench
        status={story}
        note="La última de la pila es la de arriba. ¿Qué hay que anotar primero para abrir siempre antes la izquierda?"
        actions={
          <>
            <NextButton
              label="Abrir la de arriba"
              over={over}
              onPress={() => setWalk(over ? startWalk(notedFirst) : openTop(walk))}
            />
            <Choice
              legend="Anotar primero"
              options={SIDES}
              value={notedFirst}
              onChange={(side) => setWalk(startWalk(side))}
            />
          </>
        }
      >
        <Notebook
          label="La pila, de abajo hacia arriba"
          columns={1}
          inline
          notes={[
            { key: 'pila', head: 'pila', text: stackOf(stack) },
            {
              key: 'abiertas',
              head: 'abiertas',
              text: namesOf(opened),
              tone: 'lit',
            },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default OpenFolders;
