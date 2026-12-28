import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Miniature, type Point } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import { EMPTY_CATALOG_FILTER, FAMILY_LABELS, filterWorkshops } from '../model/catalog-filter';
import { readCatalogFilter, saveCatalogFilter } from '../model/systems-session';
import type {
  CatalogFilter,
  SystemsLanguage,
  SystemsWorkshopView,
  WorkshopCategory,
  WorkshopFamily,
} from '../model/types';
import { boxScene } from './box-scene';
import ExternalTools from './ExternalTools';
import WorkshopFamilyColumn from './WorkshopFamilyColumn';
import WorkshopRow from './WorkshopRow';

// Outside the component: a new array would draw the picture again on every key.
const ORIGIN: Point = [330, 300];

interface SystemsCatalogProps {
  language: SystemsLanguage;
  workshops: readonly SystemsWorkshopView[];
  returnFocusTo: string | null;
  onOpen: (workshopId: string) => void;
}

const FAMILIES = Object.entries(FAMILY_LABELS) as [WorkshopFamily, string][];
const FEATURED_WORKSHOP = 'cache';
const FAMILY_ORDER: readonly WorkshopCategory[] = ['machine', 'infra', 'play'];

const SystemsCatalog = ({ language, workshops, returnFocusTo, onOpen }: SystemsCatalogProps) => {
  const [filter, setFilter] = useState<CatalogFilter>(readCatalogFilter);
  const searchRef = useRef<HTMLInputElement>(null);
  const openButtons = useRef(new Map<string, HTMLButtonElement>());
  const languageName = language === 'rust' ? 'Rust' : 'Go';
  const done = workshops.filter((workshop) => workshop.completed).length;
  const visible = filterWorkshops(workshops, filter);
  const families = [...new Set(visible.map((workshop) => workshop.category))].sort(
    (first, second) => FAMILY_ORDER.indexOf(first) - FAMILY_ORDER.indexOf(second),
  );
  const pending = workshops.filter((workshop) => !workshop.completed);
  const suggested = pending.find((workshop) => workshop.id === FEATURED_WORKSHOP) ?? pending.at(0);

  useLayoutEffect(() => {
    if (returnFocusTo === null) return;
    const target = openButtons.current.get(returnFocusTo) ?? searchRef.current;
    target?.focus({ preventScroll: true });
  }, [returnFocusTo]);

  const updateFilter = (next: CatalogFilter) => {
    setFilter(next);
    saveCatalogFilter(next);
  };

  const clearFilter = () => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the search box takes the focus after the filter is cleared
    flushSync(() => updateFilter(EMPTY_CATALOG_FILTER));
    searchRef.current?.focus();
  };

  const registerOpenButton = (workshopId: string) => (node: HTMLButtonElement) => {
    openButtons.current.set(workshopId, node);
    return () => {
      openButtons.current.delete(workshopId);
    };
  };

  return (
    <>
      <PageHero
        title="Abrí la caja"
        lead={`Memoria que se fragmenta, bases que sobreviven a un corte, rayos que dibujan un mundo. Mirá cómo funciona, rompelo y construí su núcleo en ${languageName}.`}
        picture={
          <Miniature
            scene={boxScene}
            origin={ORIGIN}
            unit={52}
            viewBox="60 -110 620 760"
            label="Un edificio sin paredes: abajo la memoria, en el medio los discos y arriba un tablero"
          />
        }
      >
        {suggested && (
          <button className="button" onClick={() => onOpen(suggested.id)}>
            {`Empezá por «${suggested.title}»`}
          </button>
        )}
      </PageHero>
      <div className="page-body">
        <div className="sys-catalog-heading">
          <h2 className="section-title">{`Tres pisos, ${workshops.length} talleres`}</h2>
          <input
            ref={searchRef}
            id="sys-search"
            className="sys-search"
            type="search"
            autoComplete="off"
            placeholder="Caché, rayos, kernel, colisiones…"
            aria-label="Buscar talleres de sistemas"
            value={filter.query}
            onChange={(event) => updateFilter({ ...filter, query: event.target.value })}
          />
        </div>
        <div className="sys-filters" role="group" aria-label="Familia de talleres">
          {FAMILIES.map(([family, label]) => (
            <button
              key={family}
              aria-pressed={filter.family === family}
              onClick={() => updateFilter({ ...filter, family })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="sys-overview-progress">
          <p>
            <strong>{`${done} / ${workshops.length}`}</strong>{' '}
            <span>{`talleres con sus tres sellos en ${languageName}`}</span>
          </p>
          <progress
            value={done}
            max={workshops.length}
            aria-label="Talleres con modelo, código y checkpoint completados"
          ></progress>
          <p id="sys-count" role="status">
            {visible.length} talleres para explorar
          </p>
        </div>
        <div id="sys-catalog" className="sys-catalog">
          {families.map((family) => (
            <WorkshopFamilyColumn key={family} family={family}>
              {visible
                .filter((workshop) => workshop.category === family)
                .map((workshop) => (
                  <WorkshopRow
                    key={workshop.id}
                    workshop={workshop}
                    openRef={registerOpenButton(workshop.id)}
                    onOpen={onOpen}
                  />
                ))}
            </WorkshopFamilyColumn>
          ))}
        </div>
        {visible.length === 0 && (
          <div className="sys-empty">
            <h2>No aparece ese taller.</h2>
            <p>Probá otra idea o quitá los filtros.</p>
            <button className="button secondary" onClick={clearFilter}>
              Ver todos los talleres
            </button>
          </div>
        )}
        <section className="sys-start">
          <h2>Elegí una curiosidad. Seguí sus consecuencias.</h2>
          <p>
            En cada taller: explorás tres situaciones, verificás un núcleo con pruebas reales y
            razonás un checkpoint. Después podés descargar tu proyecto y ampliarlo. El proyecto
            completo tiene criterios manuales; los sellos registran el trabajo del taller.
          </p>
          <ul className="sys-pills">
            <li>{`${workshops.length} talleres`}</li>
            <li>{`${workshops.length * 2} núcleos programables`}</li>
            <li>Modelos paso a paso</li>
          </ul>
        </section>
        <ExternalTools />
        <details className="sys-boundaries">
          <summary>Del modelo a una implementación real</summary>
          <p>
            Los modelos corren localmente y explican sus reglas. Tu código se compila con el runner
            de Rust o Go. Un MMU de papel no programa la MMU física; una cola visual no simula el
            scheduler completo del sistema operativo. Cada taller delimita qué enseña, enlaza
            fuentes y propone pasos concretos para seguir fuera del navegador.
          </p>
          <p>
            Los proyectos reutilizan el IDE, el runner y un formato común de modelos, objetivos y
            pruebas. Las descargas ZIP usan{' '}
            <a href="https://github.com/101arrowz/fflate" target="_blank" rel="noopener noreferrer">
              fflate
            </a>
            . Tu avance sigue siendo local y se incluye al exportar la guía.
          </p>
        </details>
      </div>
    </>
  );
};

export default SystemsCatalog;
