import { useMemo, useState } from 'react';
import { counted } from '../../../../../../shared/lib/counted';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { MEMORIES_VIEW, bookShelf, keyHooks } from '../../../scenes/play/memories';
import KeyGroup from '../KeyGroup';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { tally } from '../tally';
import { PAGES, askFor, forgetful, type MemoryRule } from './memories';

const DRAWINGS = { hooks: keyHooks, shelf: bookShelf } as const;

const Memories = ({ rule }: { rule: MemoryRule }) => {
  const [state, setState] = useState(() => forgetful(rule));
  const { pages, asked, misses, story } = state;
  const scene = useMemo(() => DRAWINGS[rule.furniture](pages), [rule, pages]);
  const count = `${tally(misses, 'fallo', 'fallos')} en ${counted(asked, 'pedido', 'pedidos')}.`;

  return (
    <>
      <Miniature scene={scene} {...MEMORIES_VIEW} label={rule.picture} />
      <SceneBench
        status={story}
        noteLines={2}
        note={asked === 0 ? rule.question : `${count} ${rule.question}`}
        actions={
          <>
            <KeyGroup legend="Pedir la página">
              {PAGES.map((page) => (
                <button
                  key={page}
                  className="button small"
                  onClick={() => setState(askFor(rule, state, page))}
                >
                  {page}
                </button>
              ))}
            </KeyGroup>
            <button className="button secondary small" onClick={() => setState(forgetful(rule))}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Recuerdos"
          columns={pages.length}
          narrow={2}
          notes={pages.map((page, place) => ({
            key: rule.places[place],
            head: rule.places[place],
            text: page === null ? 'vacío' : String(page),
            tone: page === null ? undefined : 'lit',
          }))}
        />
      </SceneBench>
    </>
  );
};

export default Memories;
