import type { ExerciseSource } from '../../../../entities/exercise';

const ConceptSources = ({ sources }: { sources: readonly ExerciseSource[] }) => (
  <div className="exercise-sources">
    <span className="exercise-kicker">Para seguir el hilo</span>
    {sources.map((source) => (
      <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
        {source.title}
      </a>
    ))}
  </div>
);

export default ConceptSources;
