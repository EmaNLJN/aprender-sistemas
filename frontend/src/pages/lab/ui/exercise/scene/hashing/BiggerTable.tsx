import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { HASHING_VIEW, biggerTable } from '../../../scenes/play/hashing';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_MOVE, OLD_TABLE, isMoved, moveNext } from './bigger-table';

const BiggerTable = () => {
  const [moving, setMoving] = useState(FIRST_MOVE);
  const { table, looked, story } = moving;
  const done = isMoved(moving);
  const scene = useMemo(() => biggerTable(table, looked), [table, looked]);

  return (
    <>
      <Miniature
        scene={scene}
        {...HASHING_VIEW}
        label="Atrás, la tabla vieja, de cinco cajones; adelante, la nueva, de diez"
      />
      <SceneBench
        status={story}
        note={`Tabla vieja: ${OLD_TABLE.join(' ')}. Un 0 es un cajón vacío. ¿Cuáles cambian de cajón?`}
        actions={
          <NextButton
            label="Mudar la clave que sigue"
            over={done}
            onPress={() => setMoving(done ? FIRST_MOVE : moveNext(moving))}
          />
        }
      >
        <Notebook
          label="La tabla nueva"
          columns={10}
          narrow={5}
          notes={table.map((key, drawer) => ({
            key: drawer,
            head: String(drawer),
            text: String(key),
            tone: key === 0 ? undefined : 'lit',
          }))}
        />
      </SceneBench>
    </>
  );
};

export default BiggerTable;
