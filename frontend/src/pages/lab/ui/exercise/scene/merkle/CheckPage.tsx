import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
import Choice from '../Choice';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import {
  ROOT,
  isChecked,
  joinNeighbour,
  knownTree,
  neighboursOf,
  pathOf,
  startCheck,
} from './check-page';
import { PIECES } from './fingerprint-tree';

const OFFERS = [
  { value: 'real', label: 'la auténtica' },
  { value: 'false', label: 'una falsa' },
];

const CheckPage = () => {
  const [check, setCheck] = useState(() => startCheck(2, true));
  const { page, real, climbed, story } = check;
  const checked = isChecked(check);
  const scene = useMemo(
    () => listTree(knownTree(check), pathOf(page).slice(0, climbed.length)),
    [check, page, climbed],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...LIST_TREE_VIEW}
        label="El árbol de huellas de un libro de cuatro páginas. Lo que no sabés está con un signo de pregunta"
      />
      <SceneBench
        status={story}
        note="Tenés sólo dos vecinas. ¿Alcanza para saber si la página es auténtica?"
        actions={
          <>
            <NextButton
              label="Juntar con la vecina"
              over={checked}
              onPress={() => setCheck(checked ? startCheck(page, real) : joinNeighbour(check))}
            />
            <Choice
              legend="Página"
              options={PIECES.map((_, value) => ({ value, label: String(value) }))}
              value={page}
              onChange={(next) => setCheck(startCheck(next, real))}
            />
            <Choice
              legend="Te ofrecen"
              options={OFFERS}
              value={real ? 'real' : 'false'}
              onChange={(offer) => setCheck(startCheck(page, offer === 'real'))}
            />
          </>
        }
      >
        <Notebook
          label="Lo que sabés"
          columns={1}
          inline
          notes={[
            {
              key: 'huella',
              head: 'tu huella',
              text: String(climbed[climbed.length - 1]),
              tone: 'lit',
            },
            { key: 'vecinas', head: 'vecinas', text: neighboursOf(page).join(', ') },
            { key: 'raiz', head: 'raíz publicada', text: String(ROOT) },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default CheckPage;
