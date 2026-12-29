import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { ROTATION_VIEW, standingTree } from '../../../scenes/play/tree';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { TREES, inOrder, planted, rotateRight, shapeOf } from './rotation';

const Rotation = () => {
  const [start, setStart] = useState(0);
  const [rotated, setRotated] = useState(() => planted(TREES[0]));
  const { tree, story } = rotated;
  const scene = useMemo(() => standingTree(tree), [tree]);

  const plant = (index: number) => {
    setStart(index);
    setRotated(planted(TREES[index]));
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...ROTATION_VIEW}
        label="Un árbol de cajas numeradas: la raíz arriba, y cada hijo un escalón más abajo"
      />
      <SceneBench
        status={story}
        note="¿Qué cambia al rotar, y qué no cambia nunca?"
        actions={
          <>
            <button className="button" onClick={() => setRotated(rotateRight(tree))}>
              Rotar a la derecha
            </button>
            <Choice
              legend="Empezar con"
              options={TREES.map((option, value) => ({ value, label: shapeOf(option) }))}
              value={start}
              onChange={plant}
            />
          </>
        }
      >
        <Notebook
          label="El árbol, escrito"
          columns={1}
          inline
          notes={[
            { key: 'forma', head: 'forma', text: shapeOf(tree) },
            { key: 'orden', head: 'en orden', text: inOrder(tree).join(' '), tone: 'lit' },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default Rotation;
