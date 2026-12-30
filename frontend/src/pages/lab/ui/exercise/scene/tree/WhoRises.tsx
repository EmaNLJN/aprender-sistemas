import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { TREE_VIEW, scoreTree } from '../../../scenes/play/tree';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { shapeOf } from './rotation';
import { GONE, SCORES, bothSides, riseTo } from './who-rises';

const NOTATION = '15(5,25) es un 15 con el 5 en Menos y el 25 en Mas.';

const WhoRises = () => {
  const [top, setTop] = useState<number | null>(null);
  const rise = useMemo(() => (top === null ? null : riseTo(top)), [top]);
  const sides = useMemo(() => bothSides(top), [top]);
  const scene = useMemo(() => scoreTree(top, sides, rise?.misplaced ?? []), [top, sides, rise]);
  const above = top === null ? 'con el lugar de arriba vacío' : `con el ${top} arriba`;

  return (
    <>
      <Miniature scene={scene} {...TREE_VIEW} label={`Un árbol de puntajes ${above}`} />
      <SceneBench
        status={
          rise?.story ?? `Sacaron al ${GONE}, que estaba arriba y tenía a alguien de cada lado.`
        }
        note={`Dos pueden subir sin romper nada. ¿Cuáles? ${NOTATION}`}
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
            { key: 'menos', head: 'Menos', text: shapeOf(sides.less) },
            {
              key: 'arriba',
              head: 'arriba',
              text: top === null ? '–' : String(top),
              tone: rise === null ? undefined : rise.keepsOrder ? 'lit' : 'off',
            },
            { key: 'mas', head: 'Mas', text: shapeOf(sides.more) },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default WhoRises;
