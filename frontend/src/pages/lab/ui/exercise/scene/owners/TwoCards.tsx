import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { OWNERS_VIEW, twoCards } from '../../../scenes/play/owners';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_CARDS, askForPlaces, copyCard, crossOut } from './two-cards';

const TwoCards = () => {
  const [cards, setCards] = useState(FIRST_CARDS);
  const { recipe, fresh, shared, story } = cards;
  const scene = useMemo(() => twoCards({ recipe, fresh, shared }), [recipe, fresh, shared]);

  return (
    <>
      <Miniature
        scene={scene}
        {...OWNERS_VIEW}
        label="Dos carteles, receta y nueva, y los casilleros a los que llevan"
      />
      <SceneBench
        status={story}
        note="¿Cuándo le cambia la receta a tu amiga?"
        actions={
          <>
            <button
              className="button exercise-bench-code"
              onClick={() => setCards(copyCard(cards))}
            >
              nueva := receta
            </button>
            <button className="button" onClick={() => setCards(askForPlaces(cards))}>
              Pedir lugares nuevos
            </button>
            <button className="button secondary" onClick={() => setCards(crossOut(cards))}>
              Tachar en nueva
            </button>
            <button className="button secondary small" onClick={() => setCards(FIRST_CARDS)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Qué se lee desde cada una"
          columns={2}
          notes={[
            { key: 'receta', head: 'receta', text: recipe.join(' '), tone: 'lit' },
            {
              key: 'nueva',
              head: 'nueva',
              text: fresh === null ? 'todavía no existe' : fresh.join(' '),
              tone: fresh === null ? undefined : 'lit',
            },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default TwoCards;
