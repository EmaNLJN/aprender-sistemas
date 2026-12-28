import { useStore } from 'zustand';
import { routeStore, type GuideLanguage } from '../../../entities/guide';
import { Miniature, type Point } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import { projectProgress } from '../model/project-progress';
import { BUILDING_SCENES } from './building-scene';
import { builtLabel } from './built-label';
import { FLOOR_PAINTS } from './floor-paints';
import MilestoneFloor from './MilestoneFloor';
import ProjectExample from './ProjectExample';

// Outside the component: a new array would draw the picture again on every key.
const ORIGIN: Point = [330, 330];

interface ProjectPageProps {
  language: GuideLanguage;
}

const selectRevision = (state: { revision: number }) => state.revision;

const ProjectPage = ({ language }: ProjectPageProps) => {
  useStore(routeStore.changes, selectRevision);
  const { milestones, completedCount } = projectProgress(
    routeStore.getProgress().milestones,
    language,
  );
  const languageName = language === 'go' ? 'Go' : 'Rust';
  const built = builtLabel(completedCount, milestones.length);

  return (
    <div className="project-page">
      <PageHero
        title="Tu edificio, piso por piso"
        lead={`Un pequeño almacén clave-valor en ${languageName}. Cada capacidad te da una razón para aprender el siguiente concepto. El proyecto tiene su propio avance: los ejercicios del recorrido lo preparan.`}
        picture={
          <Miniature
            scene={BUILDING_SCENES[completedCount]!}
            origin={ORIGIN}
            unit={46}
            viewBox="60 -90 560 660"
            label={`Un edificio en obra: ${built}`}
          />
        }
      >
        <strong className="project-built">{built}</strong>
      </PageHero>
      <div className="page-body">
        <ProjectExample />
        <h2 className="section-title">Los cinco pisos</h2>
        <ol className="project-floors">
          {milestones.map((milestone, level) => (
            <li key={milestone.id}>
              <MilestoneFloor
                milestone={milestone}
                paint={FLOOR_PAINTS[level]!}
                onToggle={() => routeStore.toggleMark('milestones', milestone.id)}
              />
            </li>
          ))}
        </ol>
        <div className="project-recommendation">
          <p>
            <strong>¿Preferís un reto con tests externos?</strong>
            <br />
            {
              'CodeCrafters propone construir una shell o un servidor HTTP. Protohackers prueba tus servidores de protocolos. '
            }
            <a href="#biblioteca">Encontralos en la biblioteca</a>
            {'.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProjectPage;
