import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { focusTimer, RoutePage } from '../../pages/route';
import { getContent } from '../content/content';

declare global {
  interface Window {
    TallerRoute: Readonly<{
      mount: typeof mount;
      unmount: typeof unmount;
      resetTimer: typeof resetTimer;
    }>;
  }
}

let root: Root | null = null;

function unmount(): void {
  root?.unmount();
  root = null;
}

function mount(
  host: HTMLElement | null,
  requestedLanguage: string,
  toast: (message: string) => void,
): void {
  unmount();
  if (!host) return;

  const language = requestedLanguage === 'go' ? 'go' : 'rust';
  const current = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar el recorrido.', error);
    },
  });
  root = current;
  // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- app.js moves the focus and reads #main right after mount returns
  flushSync(() => {
    current.render(<RoutePage guide={getContent().guide} language={language} notify={toast} />);
  });
}

function resetTimer(): void {
  focusTimer.reset();
}

window.TallerRoute = Object.freeze({ mount, unmount, resetTimer });
