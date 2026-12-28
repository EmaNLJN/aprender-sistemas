import type { RefObject } from 'react';
import {
  LIBRARY_COSTS,
  LIBRARY_LANGUAGES,
  type LibraryCategory,
} from '../../../shared/config/url-grammar';
import type { LibraryFilters } from '../model/filter-resources';

interface LibraryFiltersBarProps {
  filters: LibraryFilters;
  searchRef: RefObject<HTMLInputElement | null>;
  onChange: (change: Partial<LibraryFilters>) => void;
}

const CATEGORY_CHIPS: ReadonlyArray<{ value: LibraryCategory; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'ejercicios', label: 'Ejercicios' },
  { value: 'proyectos', label: 'Proyectos' },
  { value: 'lectura', label: 'Lectura' },
  { value: 'herramientas', label: 'Herramientas' },
];

const LibraryFiltersBar = ({ filters, searchRef, onChange }: LibraryFiltersBarProps) => (
  <div className="library-filters">
    <input
      ref={searchRef}
      id="resource-search"
      className="library-search"
      type="search"
      value={filters.query}
      onChange={(event) => onChange({ query: event.target.value })}
      placeholder="Buscar un recurso, tema o formato…"
      aria-label="Buscar recursos"
    />
    <select
      id="filter-language"
      aria-label="Filtrar por lenguaje"
      value={filters.language}
      onChange={(event) =>
        onChange({
          language: LIBRARY_LANGUAGES.find((value) => value === event.target.value) ?? 'all',
        })
      }
    >
      <option value="all">Todos los lenguajes</option>
      <option value="rust">Rust</option>
      <option value="go">Go</option>
    </select>
    <select
      id="filter-cost"
      aria-label="Filtrar por acceso"
      value={filters.cost}
      onChange={(event) =>
        onChange({ cost: LIBRARY_COSTS.find((value) => value === event.target.value) ?? 'all' })
      }
    >
      <option value="all">Cualquier acceso</option>
      <option value="gratis">Acceso gratuito</option>
      <option value="mixto">Gratis + pago</option>
    </select>
    <div className="library-chips" role="group" aria-label="Tipo de recurso">
      {CATEGORY_CHIPS.map(({ value, label }) => (
        <button
          className="library-chip"
          aria-pressed={filters.category === value}
          onClick={() => onChange({ category: value })}
          key={value}
        >
          {label}
        </button>
      ))}
    </div>
    <label className="library-chip library-only-favorites">
      <input
        id="filter-favorites"
        type="checkbox"
        checked={filters.favoritesOnly}
        onChange={(event) => onChange({ favoritesOnly: event.target.checked })}
      />
      {' Solo mis favoritos'}
    </label>
  </div>
);

export default LibraryFiltersBar;
