import { sectionOf, type Exercise } from '../../../../entities/exercise';
import type { LevelFilter } from '../../model/map-selectors';
import { LEVELS } from './level-options';

interface LevelTabsProps {
  exercises: readonly Exercise[];
  level: LevelFilter;
  onLevel: (level: LevelFilter) => void;
}

const LevelTabs = ({ exercises, level, onLevel }: LevelTabsProps) => (
  <>
    <div className="lab-map-levels" role="group" aria-label="Nivel de aprendizaje">
      <button aria-pressed={level === 'all'} onClick={() => onLevel('all')}>
        <strong>Todos los niveles</strong>
        <span className="sr-only">{`${exercises.length} desafíos · a tu ritmo`}</span>
      </button>
      {LEVELS.map(([id, title, subtitle]) => (
        <button key={id} aria-pressed={level === id} onClick={() => onLevel(id)}>
          <strong>
            {title}
            <small>{exercises.filter((exercise) => sectionOf(exercise) === id).length}</small>
          </strong>
          <span className="sr-only">{subtitle}</span>
        </button>
      ))}
    </div>
    <p className="lab-map-note">
      Los niveles describen la complejidad de los desafíos. Podés saltar, volver y mezclar temas;
      completar una etapa no certifica experiencia profesional.
    </p>
  </>
);

export default LevelTabs;
