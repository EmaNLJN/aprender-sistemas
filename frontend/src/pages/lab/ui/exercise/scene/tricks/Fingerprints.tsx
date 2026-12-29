import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { ROWS_VIEW, cableRows } from '../../../scenes/play/tricks';
import CableRow from '../CableRow';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { WEIGHTS, isLit } from '../cables';

const WANTED = 0b10110010;

function storyOf(photo: number): string {
  const different = WEIGHTS.filter((weight) => isLit(photo ^ WANTED, weight)).length;
  if (different === 0) return 'Las dos huellas son iguales: ningún cable distinto.';
  const cables = different === 1 ? '1 cable distinto' : `${different} cables distintos`;
  return `Hay ${cables} entre las dos huellas.`;
}

const Fingerprints = () => {
  const [photo, setPhoto] = useState(WANTED);
  const scene = useMemo(() => cableRows(WANTED, photo), [photo]);

  return (
    <>
      <Miniature
        scene={scene}
        {...ROWS_VIEW}
        label="Dos filas de ocho cables: la huella buscada y la de otra foto"
      />
      <SceneBench
        status={storyOf(photo)}
        note="Los buscadores usan 64 cables por foto. Acá hay 8: tocalos, y mirá cuáles cambian."
        actions={
          <CableRow
            label="Huella de la otra foto"
            number={photo}
            onFlip={(weight) => setPhoto(photo ^ weight)}
          />
        }
      >
        <p className="exercise-legend" aria-hidden="true">
          ¿Son distintos?
        </p>
        <Notebook
          label="¿Son distintos?"
          columns={8}
          notes={WEIGHTS.map((weight) => ({
            key: weight,
            head: String(weight),
            text: isLit(photo ^ WANTED, weight) ? 'sí' : 'no',
            tone: isLit(photo ^ WANTED, weight) ? 'off' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default Fingerprints;
