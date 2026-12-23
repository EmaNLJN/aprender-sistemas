import { useRef } from 'react';
import { useStore } from 'zustand';
import { routeStore, type GuideResource } from '../../../entities/guide';
import { filterResources, type LibraryFilters } from '../model/filter-resources';
import { resultsLabel } from '../model/resource-labels';
import useLibraryFilters from '../model/use-library-filters';
import EmptyLibrary from './EmptyLibrary';
import LibraryFiltersBar from './LibraryFiltersBar';
import ResourceCard from './ResourceCard';

interface LibraryPageProps {
  resources: GuideResource[];
  initialFilters: LibraryFilters;
  onFiltersChange: (filters: LibraryFilters) => void;
}

const LibraryPage = ({ resources, initialFilters, onFiltersChange }: LibraryPageProps) => {
  useStore(routeStore.changes, (state) => state.revision);
  const [filters, changeFilters] = useLibraryFilters(initialFilters, onFiltersChange);
  const searchRef = useRef<HTMLInputElement>(null);
  const favorites = routeStore.getProgress().favorites;
  const visible = filterResources(resources, filters, favorites);

  const toggleFavorite = (id: string) => {
    routeStore.toggleMark('favorites', id);
  };

  const clearFilters = () => {
    changeFilters(null);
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
      <LibraryFiltersBar filters={filters} searchRef={searchRef} onChange={changeFilters} />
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
            />
          ))
        ) : (
          <EmptyLibrary onClear={clearFilters} />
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
