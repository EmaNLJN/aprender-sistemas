import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { TREE_VIEW, scoreTree } from '../../../scenes/play/tree';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { GONE, SCORES, bothSides, riseTo } from './who-rises';

const WhoRises = () => {
  const [top, setTop] = useState<number | null>(null);
  const rise = useMemo(() => (top === null ? null : riseTo(top)), [top]);
  const { less, more } = bothSides(top);
  const scene = useMemo(() => scoreTree(top, rise?.misplaced ?? []), [top, rise]);

  return (
    <>
      <Miniature
        scene={scene}
        {...TREE_VIEW}
        label="Un árbol de puntajes con el lugar de arriba vacío"
      />
      <SceneBench
        status={rise?.story ?? `Sacaron al ${GONE}, que estaba arriba y tenía a los dos lados.`}
        note="Dos pueden subir sin romper nada. ¿Cuáles?"
        actions={
          <Choice
            legend="Sube el"
            options={SCORES.map((score) => ({ value: score, label: String(score) }))}
            value={top}
            onChange={setTop}
          />
        }
      >
        <Notebook
          label="Cómo queda"
          columns={1}
          inline
          notes={[
            { key: 'menos', head: 'Menos', text: less.join(' ') },
            {
              key: 'arriba',
              head: 'arriba',
              text: top === null ? '–' : String(top),
              tone: rise === null ? undefined : rise.keepsOrder ? 'lit' : 'off',
            },
            { key: 'mas', head: 'Mas', text: more.join(' ') },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default WhoRises;
