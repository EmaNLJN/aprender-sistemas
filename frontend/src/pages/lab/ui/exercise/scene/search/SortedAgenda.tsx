import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
import KeyRow from '../KeyRow';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_AGENDA, NAMES, choose, goDown } from './sorted-agenda';

const SortedAgenda = () => {
  const [agenda, setAgenda] = useState(FIRST_AGENDA);
  const { places, going, story } = agenda;
  const scene = useMemo(
    () => listTree(places, going === null ? [] : [going.place]),
    [places, going],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...LIST_TREE_VIEW}
        label="Un árbol de nombres: a la izquierda de cada uno, los que vienen antes"
      />
      <SceneBench
        status={story}
        note="¿Cambia algo si los anotás en otro orden?"
        actions={
          <>
            <button className="button" onClick={() => setAgenda(goDown(agenda))}>
              Comparar y bajar
            </button>
            <KeyRow
              label="Anotar a alguien"
              legend="Anotar a"
              keys={NAMES}
              nameOf={(name) => `Anotar a ${name}`}
              onPress={(name) => setAgenda(choose(agenda, name))}
            />
            <button className="button secondary small" onClick={() => setAgenda(FIRST_AGENDA)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="La agenda, por lugar"
          columns={5}
          narrow={3}
          most={9}
          notes={places.map((name, place) => ({
            key: place,
            head: String(place),
            text: name === '' ? 'vacío' : name,
            tone: place === going?.place ? 'lit' : undefined,
            current: place === going?.place,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default SortedAgenda;
