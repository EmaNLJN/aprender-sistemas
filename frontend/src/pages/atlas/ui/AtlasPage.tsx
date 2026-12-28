import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Miniature, type Point } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import type { AtlasConcept, AtlasLanguage } from '../model/types';
import {
  clearFilters,
  selectConcept,
  setCategory,
  setLevel,
  setQuery,
  type AtlasSession,
} from '../model/atlas-session';
import { filterConcepts } from '../model/filter-concepts';
import AtlasFilters from './AtlasFilters';
import ConceptDetail from './ConceptDetail';
import ConceptIndex from './ConceptIndex';
import { roomsScene } from './rooms-scene';

// Outside the component: a new array would draw the picture again on every key.
const ORIGIN: Point = [300, 190];

interface AtlasPageProps {
  entries: AtlasConcept[];
  initialSession: AtlasSession;
  language: AtlasLanguage;
  onSessionChange: (session: AtlasSession) => void;
}

const AtlasPage = ({ entries, initialSession, language, onSessionChange }: AtlasPageProps) => {
  const [session, setSession] = useState(initialSession);
  const latestSessionRef = useRef(initialSession);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const languageName = language === 'go' ? 'Go' : 'Rust';
  const categories = [...new Set(entries.map((entry) => entry.category))];
  const filtered = filterConcepts(entries, session);
  const selectedEntry =
    filtered.find((entry) => entry.id === session.selected) || filtered[0] || null;
  const selectedIndex = selectedEntry
    ? filtered.findIndex((entry) => entry.id === selectedEntry.id)
    : -1;

  const updateSession = (change: (current: AtlasSession) => AtlasSession) => {
    const next = change(latestSessionRef.current);
    latestSessionRef.current = next;
    onSessionChange(next);
    setSession(next);
  };

  const chooseConcept = (id: string) => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the heading has to exist before it takes the focus
    flushSync(() => updateSession((current) => selectConcept(current, id)));
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  };

  const resetFilters = () => {
    updateSession(clearFilters);
    searchInputRef.current?.focus();
  };

  const navigate = (offset: number) => {
    const target = filtered[selectedIndex + offset];
    if (target) chooseConcept(target.id);
  };

  return (
    <section className="atlas-shell" aria-labelledby="atlas-title">
      <PageHero
        title={<span id="atlas-title">Un cuarto por idea</span>}
        lead={`El Atlas explica el porqué de cada parte de ${languageName}. Entrá al cuarto que necesites.`}
        picture={
          <Miniature
            scene={roomsScene}
            origin={ORIGIN}
            unit={50}
            viewBox="0 -10 640 590"
            label="Seis cuartos sin techo, cada uno de un color"
          />
        }
      />
      <div className="page-body">
        <div className="atlas-layout">
          <div className="atlas-side">
            <AtlasFilters
              filters={session}
              categories={categories}
              searchInputRef={searchInputRef}
              onQueryChange={(query) => updateSession((current) => setQuery(current, query))}
              onCategoryChange={(category) =>
                updateSession((current) => setCategory(current, category))
              }
              onLevelChange={(level) => updateSession((current) => setLevel(current, level))}
              onClear={resetFilters}
            />

            <p id="atlas-results" className="atlas-results" role="status" aria-live="polite">
              {filtered.length} de {entries.length} conceptos · {languageName}
            </p>
            <ConceptIndex
              concepts={entries}
              filtered={filtered}
              selectedId={selectedEntry?.id}
              language={language}
              onSelect={chooseConcept}
            />
          </div>
          <div id="atlas-detail" className="atlas-detail">
            {selectedEntry ? (
              <ConceptDetail
                entry={selectedEntry}
                language={language}
                position={selectedIndex}
                total={filtered.length}
                session={session}
                headingRef={headingRef}
                onChange={updateSession}
                onNavigate={navigate}
              />
            ) : (
              <section className="atlas-empty">
                <h2>No encontré esa combinación.</h2>
                <p>Probá otra palabra o ampliá el nivel y el área para volver a explorar.</p>
                <button type="button" className="button secondary" onClick={resetFilters}>
                  Mostrar todos los conceptos
                </button>
              </section>
            )}
          </div>
        </div>
        <p className="atlas-session-note">
          Las respuestas de este atlas se mantienen durante esta visita. Al recargar la página se
          reinician; tu progreso del laboratorio se guarda por separado.
        </p>
      </div>
    </section>
  );
};

export default AtlasPage;
