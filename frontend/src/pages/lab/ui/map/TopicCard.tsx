import { isDueForReview, isSolved, levelOf, type Exercise } from '../../../../entities/exercise';
import { EXERCISE_LEVEL_LABELS } from '../../../../shared/config/levels';
import { Miniature } from '../../../../shared/ui/miniature';
import { exerciseNumber, topicNumber, type LabRecords } from '../../model/map-selectors';
import { TOPIC_WINDOW, topicPicture } from '../scenes/topic-picture';

interface TopicCardProps {
  // Every exercise of the topic, and the ones that the filters let through.
  topic: readonly Exercise[];
  shown: readonly Exercise[];
  exercises: readonly Exercise[];
  records: LabRecords;
  now: number;
  selectedId: string | null;
  onOpen: (id: string) => void;
}

function progressLabel(total: number, solved: number): string {
  if (solved) return `${solved} de ${total}`;
  return `${total} ${total === 1 ? 'ejercicio' : 'ejercicios'}`;
}

const TopicCard = ({
  topic,
  shown,
  exercises,
  records,
  now,
  selectedId,
  onOpen,
}: TopicCardProps) => {
  const [first] = shown;
  const picture = topicPicture(first.topicId);
  const solved = topic.filter((exercise) => isSolved(records[exercise.id])).length;
  return (
    <article className="lab-map-card">
      <div className="lab-map-frame" data-sky={picture.sky}>
        <Miniature
          scene={picture.scene}
          origin={picture.origin}
          unit={picture.unit}
          viewBox={TOPIC_WINDOW}
        />
      </div>
      <div className="lab-map-card-head">
        <h3>{first.topic}</h3>
        <span className={`lab-map-progress${solved ? ' is-started' : ''}`}>
          {progressLabel(topic.length, solved)}
        </span>
      </div>
      <p className="lab-map-topic">
        {'Tema '}
        <span className="lab-map-topic-number">
          {String(topicNumber(first, exercises)).padStart(2, '0')}
        </span>
        {' · '}
        <span className="lab-map-topic-level">{EXERCISE_LEVEL_LABELS[levelOf(first)]}</span>
      </p>
      <div className="lab-map-nodes">
        {shown.map((exercise) => {
          const done = isSolved(records[exercise.id]);
          const due = isDueForReview(records[exercise.id], now);
          const current = exercise.id === selectedId;
          return (
            <button
              key={exercise.id}
              className={`lab-map-node${done ? ' is-complete' : ''}${due ? ' is-due' : ''}${current ? ' is-current' : ''}`}
              title={exercise.title}
              aria-label={`${done ? 'Resuelto. ' : ''}${exercise.title}`}
              onClick={() => onOpen(exercise.id)}
            >
              {done ? '✓' : exerciseNumber(exercise, exercises)}
            </button>
          );
        })}
      </div>
      <p className="lab-map-titles">{shown.map((exercise) => exercise.title).join(' · ')}</p>
    </article>
  );
};

export default TopicCard;
