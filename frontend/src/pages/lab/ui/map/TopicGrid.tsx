import { isDueForReview, isSolved, levelOf, type Exercise } from '../../../../entities/exercise';
import { EXERCISE_LEVEL_LABELS } from '../../../../shared/config/levels';
import { exerciseNumber, topicNumber, type LabRecords } from '../../model/map-selectors';

interface TopicGridProps {
  exercises: readonly Exercise[];
  visible: readonly Exercise[];
  records: LabRecords;
  now: number;
  selectedId: string | null;
  dueOnly: boolean;
  onOpen: (id: string) => void;
  onClear: () => void;
}

interface TopicNodeProps {
  exercise: Exercise;
  number: string;
  solved: boolean;
  due: boolean;
  current: boolean;
  onOpen: (id: string) => void;
}

const TopicNode = ({ exercise, number, solved, due, current, onOpen }: TopicNodeProps) => (
  <button
    className={`challenge-node ${solved ? 'is-complete' : ''} ${due ? 'is-due' : ''} ${current ? 'is-current' : ''}`}
    title={exercise.title}
    aria-label={`${solved ? 'Resuelto. ' : ''}${exercise.title}`}
    onClick={() => onOpen(exercise.id)}
  >
    {solved ? '✓' : number}
  </button>
);

const TopicGrid = ({
  exercises,
  visible,
  records,
  now,
  selectedId,
  dueOnly,
  onOpen,
  onClear,
}: TopicGridProps) => {
  const topics = [...new Set(visible.map((exercise) => exercise.topicId))];
  if (!topics.length) {
    return (
      <div className="lab-empty">
        <h2>{dueOnly ? 'Hoy no tenés repasos vencidos.' : 'No encontré ese desafío.'}</h2>
        <p>
          {dueOnly
            ? 'Podés avanzar, repetir uno resuelto o elegir un experimento al azar.'
            : 'Probá buscar “errores”, “slices”, “memoria” o un título.'}
        </p>
        <button className="button secondary" onClick={onClear}>
          Ver todos los desafíos
        </button>
      </div>
    );
  }
  return topics.map((topic) => {
    const group = visible.filter((exercise) => exercise.topicId === topic);
    const first = group[0];
    const total = exercises.filter((exercise) => exercise.topicId === topic);
    const solvedTotal = total.filter((exercise) => isSolved(records[exercise.id])).length;
    return (
      <article className="topic-card" key={topic}>
        <span className="topic-level">{EXERCISE_LEVEL_LABELS[levelOf(first)]}</span>
        <div className="topic-head">
          <span className="topic-index">
            {String(topicNumber(first, exercises)).padStart(2, '0')}
          </span>
          <h2>{first.topic}</h2>
          <span className="topic-fraction">{`${solvedTotal}/${total.length}`}</span>
        </div>
        <div className="challenge-nodes">
          {group.map((exercise) => (
            <TopicNode
              key={exercise.id}
              exercise={exercise}
              number={exerciseNumber(exercise, exercises)}
              solved={isSolved(records[exercise.id])}
              due={isDueForReview(records[exercise.id], now)}
              current={exercise.id === selectedId}
              onOpen={onOpen}
            />
          ))}
        </div>
        <p className="topic-note">{group.map((exercise) => exercise.title).join(' · ')}</p>
      </article>
    );
  });
};

export default TopicGrid;
