import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { LIST_TREE_VIEW, listTree } from '../../../scenes/play/list-tree';
import KeyGroup from '../KeyGroup';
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
            <KeyGroup legend="Anotar a">
              {NAMES.map((name) => (
                <button
                  key={name}
                  className="button secondary small"
                  onClick={() => setAgenda(choose(agenda, name))}
                >
                  {name}
                </button>
              ))}
              <button className="button secondary small" onClick={() => setAgenda(FIRST_AGENDA)}>
                Empezar de nuevo
              </button>
            </KeyGroup>
          </>
        }
      >
        <Notebook
          label="La agenda, por lugar"
          columns={4}
          narrow={3}
          notes={places.flatMap((name, place) =>
            name === ''
              ? []
              : [
                  {
                    key: place,
                    head: String(place),
                    text: name,
                    tone: place === going?.place ? ('lit' as const) : undefined,
                    current: place === going?.place,
                  },
                ],
          )}
        />
      </SceneBench>
    </>
  );
};

export default SortedAgenda;
