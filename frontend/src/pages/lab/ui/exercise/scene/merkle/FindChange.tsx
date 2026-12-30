import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
import Choice from '../Choice';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { MINE, compareLeft, otherTree, startHunt } from './find-change';
import { PIECES } from './fingerprint-tree';

const FindChange = () => {
  const [hunt, setHunt] = useState(() => startHunt(0));
  const { changed, path, over, story } = hunt;
  const scene = useMemo(() => listTree(otherTree(changed).map(String), path), [changed, path]);

  return (
    <>
      <Miniature
        scene={scene}
        {...LIST_TREE_VIEW}
        label="El árbol de huellas de la otra computadora, con el camino que ya recorriste"
      />
      <SceneBench
        status={story}
        note="En los dos, primero está la raíz, y al final, los pedazos. ¿Cuántas comparaciones harían falta con ocho pedazos?"
        actions={
          <>
            <NextButton
              label="Comparar las de la izquierda"
              over={over}
              onPress={() => setHunt(over ? startHunt(changed) : compareLeft(hunt))}
            />
            <Choice
              legend="Pedazo distinto"
              options={PIECES.map((_, value) => ({ value, label: String(value) }))}
              value={changed}
              onChange={(next) => setHunt(startHunt(next))}
            />
          </>
        }
      >
        <Notebook
          label="Los dos árboles"
          columns={1}
          inline
          notes={[
            { key: 'mio', head: 'mi árbol', text: MINE.join(', ') },
            { key: 'otro', head: 'el otro', text: otherTree(changed).join(', '), tone: 'lit' },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default FindChange;
