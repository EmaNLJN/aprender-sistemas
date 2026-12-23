import { createRoot, type Root } from 'react-dom/client';
import { LibraryPage } from '../../pages/library';
import { getContent } from '../content/content';
import { UrlStateProvider, startUrlStateSync } from './url-state';

declare global {
  interface Window {
    TallerLibrary: Readonly<{ mount: typeof mount; unmount: typeof unmount }>;
  }
}

let root: Root | null = null;

function unmount(): void {
  root?.unmount();
  root = null;
}

function mount(host: HTMLElement | null): void {
  unmount();
  if (!host) return;

  startUrlStateSync();
  root = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar la Biblioteca.', error);
    },
  });
  root.render(
    <UrlStateProvider>
      <LibraryPage resources={getContent().guide.resources} />
    </UrlStateProvider>,
  );
}

window.TallerLibrary = Object.freeze({ mount, unmount });
