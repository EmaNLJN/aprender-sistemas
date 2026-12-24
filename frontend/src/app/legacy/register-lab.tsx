import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { LabPage, enterLab, type LabWorkshop } from '../../pages/lab';
import { readLinkQuery } from '../../shared/config/url-grammar';
import { getContent } from '../content/content';
import { labHarness } from '../lab/server-execution';
import {
  announceWith,
  currentLabSession,
  keepLabSession,
  labApi,
  labCatalog,
  labRunner,
} from './lab-api';

let root: Root | null = null;

function workshops(): LabWorkshop[] {
  const { pc, lowlevel, infra, play } = getContent().workshops;
  return [...pc, ...lowlevel, ...infra, ...play] as unknown as LabWorkshop[];
}

function unmount(): void {
  root?.unmount();
  root = null;
  labRunner.abort();
}

function mount(
  host: HTMLElement | null,
  requestedLanguage: string,
  toast: (message: string) => void,
): void {
  unmount();
  if (!host) return;
  const language = requestedLanguage === 'go' ? 'go' : 'rust';
  announceWith(toast);
  void labHarness.refresh();
  const session = enterLab(
    currentLabSession(),
    language,
    readLinkQuery(location.search),
    labCatalog,
  );
  keepLabSession(session);
  const labRoot = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar el laboratorio.', error);
    },
  });
  root = labRoot;
  // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- app.js expects the page drawn when mount returns
  flushSync(() =>
    labRoot.render(
      <LabPage
        language={language}
        catalog={labCatalog}
        workshops={workshops()}
        runner={labRunner}
        harness={labHarness}
        initialSession={session}
        notify={toast}
        scrollToTop={() => host.scrollIntoView({ block: 'start' })}
        onSessionChange={keepLabSession}
      />,
    ),
  );
}

const { init, loadWarning, getExercises, exportState } = labApi;
const adapter = { init, loadWarning, getExercises, exportState, mount, unmount };
window.TallerLab = adapter;
