import type { ExerciseLanguage } from '../../../../entities/exercise';
import type { MapStats } from '../../model/map-stats';

interface MapHeaderProps {
  language: ExerciseLanguage;
  total: number;
  stats: MapStats;
  loadWarning: string;
  storageAvailable: boolean;
  onOpen: (id: string) => void;
}

const MapHeader = ({
  language,
  total,
  stats,
  loadWarning,
  storageAvailable,
  onOpen,
}: MapHeaderProps) => {
  const languageName = language === 'rust' ? 'Rust' : 'Go';
  return (
    <>
      <section className="lab-intro">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            {` LABORATORIO · ${languageName.toUpperCase()}`}
          </div>
          <h1>
            Aprendé tocando.
            <br />
            <em>Entendé probando.</em>
          </h1>
          <p>
            El código lo escribís vos. Un revisor te acompaña con pruebas, pistas y el porqué de
            cada resultado. Equivocarte también hace avanzar el experimento.
          </p>
        </div>
        <div className="lab-stamp" aria-label={`${total} desafíos en ${languageName}`}>
          <span>HECHO PARA EXPLORAR</span>
          <strong>{total}</strong>
          <span>{`DESAFÍOS EN ${languageName.toUpperCase()}`}</span>
        </div>
      </section>
      <div className="lab-metrics">
        <span>
          <strong>{`${stats.solved}/${total}`}</strong>
          {' resueltos'}
        </span>
        <span>
          <strong>{stats.topics}</strong> temas
        </span>
        <span>
          <strong>{stats.points}</strong> puntos de práctica
        </span>
        <span>
          <strong>{stats.due}</strong> para repasar
        </span>
      </div>
      {!storageAvailable && (
        <div className="lab-storage-warning">
          El guardado local no está disponible. Exportá tu progreso desde Método y notas antes de
          cerrar.
        </div>
      )}
      {loadWarning && (
        <div className="lab-storage-warning">
          {`${loadWarning} Exportá tu progreso desde Método y notas para conservar lo que sigue.`}
        </div>
      )}
      <div className="lab-continue">
        <div>
          <span className="small-label">UN DESAFÍO PARA HOY</span>
          <h2>{stats.next?.title || 'Tu próximo experimento'}</h2>
          <p>{stats.next?.objective || ''}</p>
        </div>
        <button className="button" onClick={() => stats.next && onOpen(stats.next.id)}>
          {`${stats.solved ? 'Seguir aprendiendo' : 'Entrar al laboratorio'} ↗`}
        </button>
      </div>
    </>
  );
};

export default MapHeader;
