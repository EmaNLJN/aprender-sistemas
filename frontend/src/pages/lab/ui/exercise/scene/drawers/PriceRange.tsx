import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { DRAWERS_VIEW, pricePages } from '../../../scenes/play/drawers';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FROM, LIMITS, NEXT, PAGES, readPage, startSearch } from './price-range';

const QUESTION = '¿Cuándo se puede dejar de leer?';

const PriceRange = () => {
  const [search, setSearch] = useState(() => startSearch(45));
  const { to, page, read, found, over, story } = search;
  const scene = useMemo(() => pricePages(page, found), [page, found]);
  const count = `Leíste ${counted(read, 'página', 'páginas')}. Encontrados: ${found.join(' ')}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...DRAWERS_VIEW}
        label="Cuatro páginas de precios. La que sigue a cada una no siempre es la de al lado"
      />
      <SceneBench
        status={story}
        note={read === 0 ? QUESTION : `${count} ${QUESTION}`}
        actions={
          <>
            <button
              className="button"
              onClick={() => setSearch(over ? startSearch(to) : readPage(search))}
            >
              {over ? 'Otra vez' : 'Leer la página'}
            </button>
            <Choice
              legend={`Desde ${FROM}`}
              options={LIMITS.map((value) => ({ value, label: `hasta ${value}` }))}
              value={to}
              onChange={(next) => setSearch(startSearch(next))}
            />
          </>
        }
      >
        <Notebook
          label="Las páginas, y cuál sigue a cada una"
          columns={2}
          narrow={1}
          inline
          notes={PAGES.map((prices, index) => ({
            key: index,
            head:
              NEXT[index] === 0
                ? `página ${index}, última`
                : `página ${index}, sigue ${NEXT[index]}`,
            text: prices.join(' '),
            tone: index === page ? 'lit' : undefined,
            current: index === page,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default PriceRange;
