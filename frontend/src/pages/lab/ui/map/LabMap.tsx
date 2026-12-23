import { labStore, type Exercise, type ExerciseLanguage } from '../../../../entities/exercise';
import { currentTime, pickAtRandom } from '../../lib/browser';
import {
  clearFilters,
  chooseLevel,
  searchFor,
  toggleDueOnly,
  toggleExtraOnly,
  type LabSession,
} from '../../model/lab-session';
import { surprisePool, type MapFilters } from '../../model/map-selectors';
import { filterStatus, mapStats } from '../../model/map-stats';
import LevelTabs from './LevelTabs';
import MapHeader from './MapHeader';
import PracticeSources from './PracticeSources';
import ProjectPath from './ProjectPath';
import TopicGrid from './TopicGrid';

interface LabMapProps {
  language: ExerciseLanguage;
  catalog: readonly Exercise[];
  filters: MapFilters;
  selectedId: string | null;
  notify: (message: string) => void;
  onSessionChange: (change: (session: LabSession) => LabSession) => void;
  onOpen: (id: string) => void;
}

function backupNote(catalog: readonly Exercise[]): string {
  const count = (language: ExerciseLanguage) =>
    catalog.filter((exercise) => exercise.language === language).length;
  return `${catalog.length} desafíos originales: ${count('rust')} de Rust y ${count('go')} de Go. Cada uno enlaza sus fuentes. Los puntos reconocen práctica; no certifican dominio. Todo tu avance se incluye al exportar la guía.`;
}

const LabMap = ({
  language,
  catalog,
  filters,
  selectedId,
  notify,
  onSessionChange,
  onOpen,
}: LabMapProps) => {
  const exercises = catalog.filter((exercise) => exercise.language === language);
  const records = labStore.getProgress().records;
  const now = currentTime();
  const stats = mapStats(exercises, records, filters, now);

  const surprise = () => {
    const choices = surprisePool(exercises, labStore.getProgress().records, filters, currentTime());
    if (!choices.length) {
      notify('No hay desafíos con estos filtros. Probá ampliar la búsqueda.');
      return;
    }
    onOpen(pickAtRandom(choices).id);
    notify('Un desafío elegido para tu próxima idea.');
  };

  return (
    <>
      <MapHeader
        language={language}
        total={exercises.length}
        stats={stats}
        loadWarning={labStore.loadWarning()}
        storageAvailable={labStore.storageAvailable()}
        onOpen={onOpen}
      />
      <div className="quest-banner">
        <p>
          <strong>¿Preferís aprender como una expedición?</strong>
          <br />
          Campaña suma mundos, katas, reparaciones y desafíos finales con desbloqueos.
        </p>
        <a className="button secondary" href="#campana">
          Jugar la campaña ↗
        </a>
      </div>
      <LevelTabs
        exercises={exercises}
        level={filters.level}
        onLevel={(level) => onSessionChange((session) => chooseLevel(session, level))}
      />
      <div className="lab-toolbar">
        <label className="search-wrap">
          <span aria-hidden="true">⌕</span>
          <input
            id="lab-search"
            name="buscar-desafio"
            autoComplete="off"
            type="search"
            value={filters.query}
            placeholder="Buscá un tema o desafío…"
            aria-label="Buscar ejercicios"
            onChange={(event) => {
              const query = event.target.value;
              onSessionChange((session) => searchFor(session, query));
            }}
          />
        </label>
        <div className="lab-toolbar-actions">
          <button
            className="button small secondary"
            aria-pressed={filters.extraOnly}
            onClick={() => onSessionChange(toggleExtraOnly)}
          >
            {`Clásicos y sistemas · ${stats.extras}`}
          </button>
          <button className="button small secondary" onClick={surprise}>
            Sorprendeme ↗
          </button>
          <button
            className="button small secondary"
            aria-pressed={filters.dueOnly}
            onClick={() => onSessionChange(toggleDueOnly)}
          >
            {`${filters.dueOnly ? 'Ver todos' : 'Repasar pendientes'}${stats.due ? ` · ${stats.due}` : ''}`}
          </button>
        </div>
      </div>
      <p id="lab-filter-status" className="lab-filter-status" role="status">
        {filterStatus(stats.visible.length, filters)}
      </p>
      <div id="lab-topic-grid" className="topic-grid">
        <TopicGrid
          exercises={exercises}
          visible={stats.visible}
          records={records}
          now={now}
          selectedId={selectedId}
          dueOnly={filters.dueOnly}
          onOpen={onOpen}
          onClear={() => onSessionChange(clearFilters)}
        />
      </div>
      <div className="lab-map-caption">
        <span>
          <i className="legend-dot" /> Resuelto con pruebas
        </span>
        <span>
          <i className="legend-dot pending" /> Repaso sugerido
        </span>
        <span>Podés explorar cualquier tema, sin bloqueos.</span>
      </div>
      <div className="lab-learning-loop">
        <div>
          <strong>01. Hacé una predicción.</strong>
          <p>Conectá la idea nueva con lo que ya sabés.</p>
        </div>
        <div>
          <strong>02. Probala en código real.</strong>
          <p>El compilador y los casos de prueba aportan evidencia.</p>
        </div>
        <div>
          <strong>03. Explicá el porqué.</strong>
          <p>Una variante y un repaso ayudan a que la idea se quede.</p>
        </div>
      </div>
      <p className="lab-backup-note">{backupNote(catalog)}</p>
      <PracticeSources language={language} />
      <ProjectPath language={language} />
    </>
  );
};

export default LabMap;
