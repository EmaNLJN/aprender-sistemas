import { useState } from 'react';
import { LEVEL_LABELS } from '../../../shared/config/levels';
import type { AtlasConcept, AtlasLanguage } from '../model/types';
import { paintOfArea } from './area-paint';
import useNarrowScreen from './useNarrowScreen';

interface ConceptIndexProps {
  concepts: AtlasConcept[];
  filtered: AtlasConcept[];
  selectedId: string | undefined;
  language: AtlasLanguage;
  onSelect: (id: string) => void;
}

const ConceptIndex = ({
  concepts,
  filtered,
  selectedId,
  language,
  onSelect,
}: ConceptIndexProps) => {
  const languageName = language === 'go' ? 'Go' : 'Rust';
  const narrow = useNarrowScreen();
  const [unfolded, setUnfolded] = useState(false);
  const areas = [...new Set(concepts.map((concept) => concept.category))].filter((area) =>
    filtered.some((concept) => concept.category === area),
  );

  const choose = (id: string) => {
    setUnfolded(false);
    onSelect(id);
  };

  return (
    <details
      className="atlas-index"
      open={!narrow || unfolded}
      onToggle={(event) => {
        if (narrow) setUnfolded(event.currentTarget.open);
      }}
    >
      <summary>
        <span>Índice de conceptos</span>
        <span id="atlas-index-count">{String(filtered.length).padStart(2, '0')}</span>
      </summary>
      <nav id="atlas-topics" aria-label={`Conceptos de ${languageName}`}>
        {areas.map((area, areaIndex) => (
          <section key={area} data-paint={paintOfArea(area)}>
            <h2 id={`atlas-area-${areaIndex}`}>{area}</h2>
            <ul aria-labelledby={`atlas-area-${areaIndex}`}>
              {filtered
                .filter((concept) => concept.category === area)
                .map((concept) => (
                  <li key={concept.id}>
                    <button
                      type="button"
                      className="atlas-topic"
                      aria-current={concept.id === selectedId ? 'true' : undefined}
                      aria-controls="atlas-detail"
                      onClick={() => choose(concept.id)}
                    >
                      <span className="atlas-topic-number">
                        {String(concepts.indexOf(concept) + 1).padStart(2, '0')}
                      </span>
                      <span className="atlas-topic-title">{concept.title}</span>
                      <span className="atlas-sr-only">{LEVEL_LABELS[concept.level]}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        {filtered.length === 0 && (
          <p className="atlas-index-empty">No hay coincidencias con estos filtros.</p>
        )}
      </nav>
      <p className="atlas-index-note">
        Elegí por curiosidad o avanzá en orden. Podés cambiar el lenguaje arriba.
      </p>
    </details>
  );
};

export default ConceptIndex;
