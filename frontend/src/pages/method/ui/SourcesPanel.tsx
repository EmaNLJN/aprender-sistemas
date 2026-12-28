import type { GuideSource } from '../../../entities/guide';

interface SourcesPanelProps {
  readonly sources: readonly GuideSource[];
}

const SourcesPanel = ({ sources }: SourcesPanelProps) => (
  <section className="method-section">
    <h2 className="section-title">Las fuentes, a mano</h2>
    <p>
      La selección combina sitios originales y experiencias de comunidad. Los hilos son opiniones,
      no un consenso. Las duraciones del recorrido son propuestas de esta guía.
    </p>
    <ul className="method-list">
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title}
          </a>
          <p>{source.note}</p>
        </li>
      ))}
    </ul>
  </section>
);

export default SourcesPanel;
