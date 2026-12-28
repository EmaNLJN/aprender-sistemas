import type { MapFilters } from '../../model/map-selectors';
import { levelHeading } from './level-options';

interface MapToolbarProps {
  filters: MapFilters;
  extras: number;
  due: number;
  onSearch: (query: string) => void;
  onExtraOnly: () => void;
  onDueOnly: () => void;
}

const MapToolbar = ({
  filters,
  extras,
  due,
  onSearch,
  onExtraOnly,
  onDueOnly,
}: MapToolbarProps) => (
  <div className="lab-map-toolbar">
    <h2 className="section-title">{levelHeading(filters.level)}</h2>
    <div className="lab-map-controls">
      <input
        id="lab-search"
        className="lab-map-search"
        name="buscar-desafio"
        autoComplete="off"
        type="search"
        value={filters.query}
        placeholder="Buscá un tema o desafío…"
        aria-label="Buscar ejercicios"
        onChange={(event) => onSearch(event.target.value)}
      />
      <button
        className="button small secondary"
        aria-pressed={filters.extraOnly}
        onClick={onExtraOnly}
      >
        {`Clásicos y sistemas · ${extras}`}
      </button>
      <button className="button small secondary" aria-pressed={filters.dueOnly} onClick={onDueOnly}>
        {`${filters.dueOnly ? 'Ver todos' : 'Repasar pendientes'}${due ? ` · ${due}` : ''}`}
      </button>
    </div>
  </div>
);

export default MapToolbar;
