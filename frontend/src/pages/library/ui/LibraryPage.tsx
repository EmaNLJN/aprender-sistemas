import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { useQueryStates } from 'nuqs';
import { useStore } from 'zustand';
import { routeStore, type GuideResource } from '../../../entities/guide';
import { Miniature, type Point } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import { filterResources } from '../model/filter-resources';
import { focusAfterToggle } from '../model/focus-after-toggle';
import { resultsLabel } from '../model/resource-labels';
import { libraryFilterOptions, libraryFilterParsers } from '../model/library-query';
import EmptyLibrary from './EmptyLibrary';
import LibraryFiltersBar from './LibraryFiltersBar';
import ResourceRow from './ResourceRow';
import { shelfScene } from './shelf-scene';

// Outside the component: a new array would draw the picture again on every key.
const ORIGIN: Point = [250, 210];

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
    <div className="library-page">
      <PageHero
        title="Tu propio estante"
        lead="Cursos, libros y proyectos que valen la pena. Guardá los que quieras tener a mano."
        picture={
          <Miniature
            scene={shelfScene}
            origin={ORIGIN}
            unit={52}
            viewBox="0 -10 640 520"
            label="Una fila de libros de colores, y una persona sentada sobre una pila"
          />
        }
      />
      <div className="page-body">
        <LibraryFiltersBar
          filters={filters}
          searchRef={searchRef}
          onChange={(change) => void setFilters(change)}
        />
        <p id="resource-results-label" className="library-results" role="status" aria-live="polite">
          {resultsLabel(visible.length, resources.length)}
        </p>
        <div id="resource-grid">
          {visible.length > 0 ? (
            <ul className="library-list">
              {visible.map((resource) => (
                <li key={resource.id}>
                  <ResourceRow
                    resource={resource}
                    isFavorite={favorites.includes(resource.id)}
                    onToggleFavorite={toggleFavorite}
                    registerFavoriteButton={registerFavoriteButton}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyLibrary onClear={clearFilters} clearButtonRef={clearButtonRef} />
          )}
        </div>
        <p className="library-notice">
          Accesos y modalidades revisados el 2 de octubre de 2026. Los recursos externos necesitan
          conexión y pueden cambiar. Los precios no se fijan aquí: revisá las condiciones de cada
          sitio.
        </p>
      </div>
    </div>
  );
};

export default LibraryPage;
