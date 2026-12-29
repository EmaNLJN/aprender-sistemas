import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { ROWS_VIEW, cableRows } from '../../../scenes/play/tricks';
import CableNotebook from '../CableNotebook';
import CableRow from '../CableRow';
import SceneBench from '../SceneBench';
import { WANTED, compare } from './fingerprints';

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
        status={compare(photo)}
        note="Los buscadores usan 64 cables por foto. Acá hay 8: tocalos, y mirá cuáles cambian."
        actions={
          <CableRow
            label="Huella de la otra foto"
            number={photo}
            onFlip={(weight) => setPhoto(photo ^ weight)}
          />
        }
      >
        <CableNotebook label="Huella buscada" number={WANTED} />
      </SceneBench>
    </>
  );
};

export default Fingerprints;
