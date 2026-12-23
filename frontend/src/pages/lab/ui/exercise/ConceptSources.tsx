import type { ExerciseSource } from '../../../../entities/exercise';

const ConceptSources = ({ sources }: { sources: readonly ExerciseSource[] }) => (
  <div className="concept-sources">
    <span className="small-label">PARA SEGUIR EL HILO</span>
    {sources.map((source) => (
      <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
        {`${source.title} ↗`}
      </a>
    ))}
  </div>
);

export default ConceptSources;
