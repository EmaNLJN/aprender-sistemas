import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { ProgressBackup } from '../../features/progress-backup';
import { MethodPage } from '../../pages/method';
import { reloadDocument } from '../../shared/lib/reload-document';
import { getContent } from '../content/content';

declare global {
  interface Window {
    TallerMethodPage: Readonly<{ mount: typeof mount; unmount: typeof unmount }>;
  }
}

let root: Root | null = null;

function unmount(): void {
  root?.unmount();
  root = null;
}

function mount(
  host: HTMLElement | null,
  notify: (message: string) => void,
  progressBackup: ProgressBackup,
  redraw: () => void,
): void {
  unmount();
  if (!host) return;

  const current = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar Método.', error);
    },
  });
  root = current;
  // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- app.js moves the focus and reads #main right after mount returns
  flushSync(() => {
    current.render(
      <MethodPage
        sources={getContent().guide.sources}
        progressBackup={progressBackup}
        notify={notify}
        reloadDocument={reloadDocument}
        redraw={redraw}
      />,
    );
  });
}

window.TallerMethodPage = Object.freeze({ mount, unmount });
