import type { ExerciseLanguage } from '../../../../entities/exercise';
import type { MapStats } from '../../model/map-stats';

interface MapSummaryProps {
  language: ExerciseLanguage;
  total: number;
  stats: MapStats;
  loadWarning: string;
  storageAvailable: boolean;
}

const MapSummary = ({ language, total, stats, loadWarning, storageAvailable }: MapSummaryProps) => (
  <>
    <ul className="lab-map-metrics">
      <li>
        <strong>{total}</strong>
        {` desafíos en ${language === 'rust' ? 'Rust' : 'Go'}`}
      </li>
      <li>
        <strong>{`${stats.solved}/${total}`}</strong>
        {' resueltos'}
      </li>
      <li>
        <strong>{stats.topics}</strong> temas
      </li>
      <li>
        <strong>{stats.points}</strong> puntos de práctica
      </li>
      <li>
        <strong>{stats.due}</strong> para repasar
      </li>
    </ul>
    {!storageAvailable && (
      <div className="lab-map-warning">
        El guardado local no está disponible. Exportá tu progreso desde Método y notas antes de
        cerrar.
      </div>
    )}
    {loadWarning && (
      <div className="lab-map-warning">
        {`${loadWarning} Exportá tu progreso desde Método y notas para conservar lo que sigue.`}
      </div>
    )}
  </>
);

export default MapSummary;
