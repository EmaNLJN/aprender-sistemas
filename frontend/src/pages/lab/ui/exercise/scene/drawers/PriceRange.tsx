import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { DRAWERS_VIEW, pricePages } from '../../../scenes/play/drawers';
import Choice from '../Choice';
import NextButton from '../NextButton';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FROM, LIMITS, NEXT, PAGES, readPage, startSearch } from './price-range';

const PriceRange = () => {
  const [search, setSearch] = useState(() => startSearch(45));
  const { to, page, read, found, over, story } = search;
  const scene = useMemo(() => pricePages(page, found), [page, found]);
  const count = `Leíste ${counted(read, 'página', 'páginas')}. Encontrados: ${found.length === 0 ? 'ninguno' : found.join(', ')}.`;

  return (
    <>
      <Miniature
        scene={scene}
        {...DRAWERS_VIEW}
        label="Cuatro páginas de precios. La que sigue a cada una no siempre es la de al lado"
      />
      <SceneBench
        status={story}
        noteLines={2}
        note={`${count} ¿Cuándo se puede dejar de leer?`}
        actions={
          <>
            <NextButton
              label="Leer la página"
              over={over}
              onPress={() => setSearch(over ? startSearch(to) : readPage(search))}
            />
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
