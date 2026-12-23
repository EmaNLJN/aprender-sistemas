import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { useQueryStates } from 'nuqs';
import { useStore } from 'zustand';
import { routeStore, type GuideResource } from '../../../entities/guide';
import { filterResources } from '../model/filter-resources';
import { focusAfterToggle } from '../model/focus-after-toggle';
import { resultsLabel } from '../model/resource-labels';
import { libraryFilterOptions, libraryFilterParsers } from '../model/library-query';
import EmptyLibrary from './EmptyLibrary';
import LibraryFiltersBar from './LibraryFiltersBar';
import ResourceCard from './ResourceCard';

interface LibraryPageProps {
  resources: GuideResource[];
}

const LibraryPage = ({ resources }: LibraryPageProps) => {
  useStore(routeStore.changes, (state) => state.revision);
  const [filters, setFilters] = useQueryStates(libraryFilterParsers, libraryFilterOptions);
  const searchRef = useRef<HTMLInputElement>(null);
  const favorites = routeStore.getProgress().favorites;
  const visible = filterResources(resources, filters, favorites);

  const favoriteButtonsRef = useRef(new Map<string, HTMLButtonElement>());
  const clearButtonRef = useRef<HTMLButtonElement>(null);

  const registerFavoriteButton = (id: string, node: HTMLButtonElement) => {
    favoriteButtonsRef.current.set(id, node);
    return () => {
      favoriteButtonsRef.current.delete(id);
    };
  };

  const toggleFavorite = (id: string) => {
    const before = visible.map((resource) => resource.id);
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the focus target only exists once React commits the save
    flushSync(() => {
      routeStore.toggleMark('favorites', id);
    });
    // The save can merge what another tab stored (ADR 0003), so the list is read again.
    const after = filterResources(resources, filters, routeStore.getProgress().favorites).map(
      (resource) => resource.id,
    );
    const nextId = focusAfterToggle(before, after, id);
    const target =
      nextId === null ? clearButtonRef.current : favoriteButtonsRef.current.get(nextId);
    target?.focus({ preventScroll: true });
  };

  const clearFilters = () => {
    void setFilters(null);
    searchRef.current?.focus();
  };

  return (
    <>
      <div className="page-heading">
        <div className="eyebrow">
          <span className="eyebrow-line" />
          {' RECURSOS CON INTENCIÓN'}
        </div>
        <h1>
          Una biblioteca.
          <br />
          <em>Tu propia ruta.</em>
        </h1>
        <p>
          Todo lo que revisamos, en un lugar. Elegí según lo que necesitás hoy; guardá tus favoritos
          para volver sin buscar de nuevo.
        </p>
      </div>
      <LibraryFiltersBar
        filters={filters}
        searchRef={searchRef}
        onChange={(change) => void setFilters(change)}
      />
      <p
        id="resource-results-label"
        className="resource-results-label"
        role="status"
        aria-live="polite"
      >
        {resultsLabel(visible.length, resources.length)}
      </p>
      <div id="resource-grid" className="resource-grid">
        {visible.length > 0 ? (
          visible.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              isFavorite={favorites.includes(resource.id)}
              onToggleFavorite={toggleFavorite}
              registerFavoriteButton={registerFavoriteButton}
            />
          ))
        ) : (
          <EmptyLibrary onClear={clearFilters} clearButtonRef={clearButtonRef} />
        )}
      </div>
      <p className="resource-notice">
        Accesos y modalidades revisados el 2 de octubre de 2026. Los recursos externos necesitan
        conexión y pueden cambiar. Los precios no se fijan aquí: revisá las condiciones de cada
        sitio.
      </p>
    </>
  );
};

export default LibraryPage;
