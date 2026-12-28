import type { Exercise } from '../../../../entities/exercise';
import type { LabRecords } from '../../model/map-selectors';
import SurpriseCard from './SurpriseCard';
import TopicCard from './TopicCard';

// The invitation follows this many topics, so that it stays in sight on a long map.
const TOPICS_BEFORE_SURPRISE = 5;

interface TopicGridProps {
  exercises: readonly Exercise[];
  visible: readonly Exercise[];
  records: LabRecords;
  now: number;
  selectedId: string | null;
  dueOnly: boolean;
  onOpen: (id: string) => void;
  onClear: () => void;
  onSurprise: () => void;
}

const EmptyMap = ({ dueOnly, onClear }: { dueOnly: boolean; onClear: () => void }) => (
  <div className="lab-map-empty">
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

const TopicGrid = ({
  exercises,
  visible,
  records,
  now,
  selectedId,
  dueOnly,
  onOpen,
  onClear,
  onSurprise,
}: TopicGridProps) => {
  const topics = [...new Set(visible.map((exercise) => exercise.topicId))];
  const cards = topics.map((topicId) => (
    <TopicCard
      key={topicId}
      topic={exercises.filter((exercise) => exercise.topicId === topicId)}
      shown={visible.filter((exercise) => exercise.topicId === topicId)}
      exercises={exercises}
      records={records}
      now={now}
      selectedId={selectedId}
      onOpen={onOpen}
    />
  ));
  return (
    <>
      {topics.length === 0 && <EmptyMap dueOnly={dueOnly} onClear={onClear} />}
      {cards.slice(0, TOPICS_BEFORE_SURPRISE)}
      <SurpriseCard key="surprise" onSurprise={onSurprise} />
      {cards.slice(TOPICS_BEFORE_SURPRISE)}
    </>
  );
};

export default TopicGrid;
