import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { OWNERS_VIEW, oneOwner } from '../../../scenes/play/owners';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_OWNER, cardOf, give, use, type Name } from './one-owner';

const NAMES: readonly Name[] = ['lista', 'otra'];

const OneOwner = () => {
  const [state, setState] = useState(FIRST_OWNER);
  const { deal, story } = state;
  const scene = useMemo(() => oneOwner(deal), [deal]);

  return (
    <>
      <Miniature
        scene={scene}
        {...OWNERS_VIEW}
        label="Dos carteles, lista y otra, y un estante con tres números"
      />
      <SceneBench
        status={story}
        note="¿Quién puede usar la lista después de cada una?"
        actions={
          <>
            <button
              className="button exercise-bench-code"
              onClick={() => setState(give(state, 'moved'))}
            >
              let otra = lista;
            </button>
            <button
              className="button exercise-bench-code"
              onClick={() => setState(give(state, 'lent'))}
            >
              let otra = &lista;
            </button>
            <div className="exercise-keys" role="group" aria-label="Usar">
              {NAMES.map((name) => (
                <button
                  key={name}
                  className="button secondary small"
                  onClick={() => setState(use(state, name))}
                >
                  {`Usar ${name}`}
                </button>
              ))}
              <button className="button secondary small" onClick={() => setState(FIRST_OWNER)}>
                Empezar de nuevo
              </button>
            </div>
          </>
        }
      >
        <Notebook
          label="Fichas"
          columns={2}
          narrow={1}
          notes={NAMES.map((name) => ({
            key: name,
            head: name,
            text: cardOf(state, name),
            tone: cardOf(state, name).startsWith('casa') ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default OneOwner;
