import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FOLDERS, isOver, openTop, startWalk, type Side } from './open-folders';

const SIDES: readonly { value: Side; label: string }[] = [
  { value: 'izquierda', label: 'la izquierda' },
  { value: 'derecha', label: 'la derecha' },
];

const namesOf = (places: readonly number[], none: string) =>
  places.length === 0 ? none : places.map((place) => FOLDERS[place]).join(' ');

const OpenFolders = () => {
  const [walk, setWalk] = useState(() => startWalk('izquierda'));
  const { notedFirst, stack, opened, story } = walk;
  const over = isOver(walk);
  const scene = useMemo(() => listTree(FOLDERS, opened), [opened]);

  return (
    <>
      <Miniature
        scene={scene}
        {...LIST_TREE_VIEW}
        label="Un árbol de carpetas. En viaje están hotel, a la izquierda, y fotos; en hotel, mapa, a la izquierda, y llaves; en fotos, playa"
      />
      <SceneBench
        status={story}
        note="¿Con cuál se abre siempre primero la de la izquierda?"
        actions={
          <>
            <button
              className="button"
              onClick={() => setWalk(over ? startWalk(notedFirst) : openTop(walk))}
            >
              {over ? 'Otra vez' : 'Abrir la de arriba'}
            </button>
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
            { key: 'pila', head: 'pila', text: namesOf(stack, 'vacía') },
            {
              key: 'abiertas',
              head: 'abiertas',
              text: namesOf(opened, 'ninguna'),
              tone: 'lit',
            },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default OpenFolders;
