import { createRoot, type Root } from 'react-dom/client';
import { DEFAULT_LIBRARY_FILTERS, LibraryPage, type LibraryFilters } from '../../pages/library';
import { getContent } from '../content/content';

declare global {
  interface Window {
    TallerLibrary: Readonly<{ mount: typeof mount; unmount: typeof unmount }>;
  }
}

let filters: LibraryFilters = DEFAULT_LIBRARY_FILTERS;
let root: Root | null = null;

function unmount(): void {
  root?.unmount();
  root = null;
}

function mount(host: HTMLElement | null): void {
  unmount();
  if (!host) return;

  root = createRoot(host, {
    onUncaughtError(error) {
      console.error('No se pudo mostrar la Biblioteca.', error);
    },
  });
  root.render(
    <LibraryPage
      resources={getContent().guide.resources}
      initialFilters={filters}
      onFiltersChange={(next) => {
        filters = next;
      }}
    />,
  );
}

window.TallerLibrary = Object.freeze({ mount, unmount });
