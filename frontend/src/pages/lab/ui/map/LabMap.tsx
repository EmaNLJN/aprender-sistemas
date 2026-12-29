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
import CampaignInvite from './CampaignInvite';
import KernelKit from './KernelKit';
import LearningLoop from './LearningLoop';
import LevelTabs from './LevelTabs';
import MapHero from './MapHero';
import MapSummary from './MapSummary';
import MapToolbar from './MapToolbar';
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

  const offersKernelKit = language === 'rust' && ['all', 'diy'].includes(filters.level);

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
      <MapHero today={stats.next} started={stats.solved > 0} onOpen={onOpen} />
      <div className="page-body">
        <MapSummary
          language={language}
          total={exercises.length}
          stats={stats}
          loadWarning={labStore.loadWarning()}
          storageAvailable={labStore.storageAvailable()}
        />
        <LevelTabs
          exercises={exercises}
          level={filters.level}
          onLevel={(level) => onSessionChange((session) => chooseLevel(session, level))}
        />
        <MapToolbar
          filters={filters}
          extras={stats.extras}
          due={stats.due}
          onSearch={(query) => onSessionChange((session) => searchFor(session, query))}
          onExtraOnly={() => onSessionChange(toggleExtraOnly)}
          onDueOnly={() => onSessionChange(toggleDueOnly)}
        />
        <p id="lab-filter-status" className="lab-map-status" role="status">
          {filterStatus(stats.visible.length, filters)}
        </p>
        <div className="lab-map-legend">
          <span>
            <i className="lab-map-dot" /> Resuelto con pruebas
          </span>
          <span>
            <i className="lab-map-dot is-due" /> Repaso sugerido
          </span>
          <span>Podés explorar cualquier tema, sin bloqueos.</span>
        </div>
        <div id="lab-topic-grid" className="lab-map-grid">
          <TopicGrid
            exercises={exercises}
            visible={stats.visible}
            records={records}
            now={now}
            selectedId={selectedId}
            dueOnly={filters.dueOnly}
            onOpen={onOpen}
            onClear={() => onSessionChange(clearFilters)}
            onSurprise={surprise}
          />
        </div>
        {offersKernelKit && <KernelKit />}
        <CampaignInvite />
        <LearningLoop />
        <p className="lab-map-note">{backupNote(catalog)}</p>
        <PracticeSources language={language} />
        <ProjectPath language={language} />
      </div>
    </>
  );
};

export default LabMap;
