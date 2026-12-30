import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { STACKS_VIEW, russianDolls } from '../../../scenes/play/stacks';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { ALL_CLOSED, SIZES, close, openNext } from './russian-dolls';

const RussianDolls = () => {
  const [dolls, setDolls] = useState(ALL_CLOSED);
  const { open, right, story } = dolls;
  const scene = useMemo(() => russianDolls(open), [open]);

  return (
    <>
      <Miniature
        scene={scene}
        {...STACKS_VIEW}
        label="Muñecas rusas, y la pila de las que están abiertas"
      />
      <SceneBench
        status={story}
        note="¿En qué orden hay que cerrarlas?"
        actions={
          <>
            <button className="button" onClick={() => setDolls(openNext(dolls))}>
              Abrir la que sigue
            </button>
            <div className="exercise-choice" role="group" aria-label="Cerrar una">
              <span aria-hidden="true">Cerrar la</span>
              {SIZES.map((size) => (
                <button
                  key={size}
                  aria-label={`Cerrar la ${size}`}
                  onClick={() => setDolls(close(dolls, size))}
                >
                  {size}
                </button>
              ))}
            </div>
            <button className="button secondary small" onClick={() => setDolls(ALL_CLOSED)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="La pila, de abajo hacia arriba"
          columns={1}
          inline
          notes={[
            {
              key: 'abiertas',
              head: 'abiertas',
              text: open.length === 0 ? 'ninguna' : open.join(' '),
            },
            { key: 'bien', head: 'bien', text: String(right), tone: right ? 'lit' : 'off' },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default RussianDolls;
