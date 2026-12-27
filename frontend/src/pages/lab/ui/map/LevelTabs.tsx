import { levelOf, type Exercise } from '../../../../entities/exercise';
import type { ExerciseLevelId } from '../../../../shared/config/levels';
import type { LevelFilter } from '../../model/map-selectors';

const LEVELS: readonly (readonly [ExerciseLevelId, string, string])[] = [
  ['essentials', 'Esenciales', 'Tus primeros pasos'],
  ['beginner', 'Inicial', 'Entendé las piezas'],
  ['medium', 'Intermedio', 'Conectá las ideas'],
  ['advanced', 'Avanzado', 'Elegí con criterio'],
  ['expert', 'Experto', 'Razoná sobre los límites'],
];

interface LevelTabsProps {
  exercises: readonly Exercise[];
  level: LevelFilter;
  onLevel: (level: LevelFilter) => void;
}

const LevelTabs = ({ exercises, level, onLevel }: LevelTabsProps) => (
  <>
    <div className="lab-levels" role="group" aria-label="Nivel de aprendizaje">
      <button aria-pressed={level === 'all'} onClick={() => onLevel('all')}>
        <strong>Todos los niveles</strong>
        <span>{`${exercises.length} desafíos · a tu ritmo`}</span>
      </button>
      {LEVELS.map(([id, title, subtitle]) => (
        <button key={id} aria-pressed={level === id} onClick={() => onLevel(id)}>
          <strong>
            {title}
            <small>{exercises.filter((exercise) => levelOf(exercise) === id).length}</small>
          </strong>
          <span>{subtitle}</span>
        </button>
      ))}
    </div>
    <p className="lab-level-note">
      Los niveles describen la complejidad de los desafíos. Podés saltar, volver y mezclar temas;
      completar una etapa no certifica experiencia profesional.
    </p>
  </>
);

export default LevelTabs;
