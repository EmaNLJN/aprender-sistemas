import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { STACKS_VIEW, browserHistory } from '../../../scenes/play/stacks';
import KeyGroup from '../KeyGroup';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_PAGE, PAGES, goBack, openPage } from './back-button';

const BackButton = () => {
  const [browser, setBrowser] = useState(FIRST_PAGE);
  const { pages, story } = browser;
  const scene = useMemo(() => browserHistory(pages), [pages]);

  return (
    <>
      <Miniature
        scene={scene}
        {...STACKS_VIEW}
        label="Una pantalla con la página abierta, y al lado, la pila del historial"
      />
      <SceneBench
        status={story}
        note="¿Qué página sale primero?"
        actions={
          <>
            <button className="button" onClick={() => setBrowser(goBack(browser))}>
              atrás
            </button>
            <KeyGroup legend="Abrir">
              {PAGES.map((page) => (
                <button
                  key={page}
                  className="button secondary small"
                  onClick={() => setBrowser(openPage(browser, page))}
                >
                  {page}
                </button>
              ))}
              <button className="button secondary small" onClick={() => setBrowser(FIRST_PAGE)}>
                Empezar de nuevo
              </button>
            </KeyGroup>
          </>
        }
      >
        <Notebook
          label="El historial, de abajo hacia arriba"
          columns={1}
          inline
          notes={[
            { key: 'historial', head: 'historial', text: pages.join(' ') },
            { key: 'estas', head: 'estás en', text: pages[pages.length - 1], tone: 'lit' },
          ]}
        />
      </SceneBench>
    </>
  );
};

export default BackButton;
