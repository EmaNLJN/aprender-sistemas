import { useState } from 'react';
import { countCompletedSteps, type GuideTrack } from '../../../entities/guide';
import { defaultOpenModule } from '../model/route-view';

interface RouteModulesProps {
  track: GuideTrack;
  completed: readonly string[];
  completedCount: number;
  stepCount: number;
  onToggleStep: (stepId: string) => void;
  onOpenLesson: (stepId: string, opener: HTMLElement) => void;
}

const ROUTE_INTRO_TAIL =
  'Cada sesión es orientativa: podés dividirla y volver. Marcá un paso cuando puedas demostrar su resultado.';

const RouteModules = ({
  track,
  completed,
  completedCount,
  stepCount,
  onToggleStep,
  onOpenLesson,
}: RouteModulesProps) => {
  const [initiallyOpen] = useState(() => defaultOpenModule(track.modules, completed));
  return (
    <section aria-labelledby="route-title">
      <div className="section-heading">
        <div>
          <h2 id="route-title">Un camino, paso a paso.</h2>
        </div>
        <span className="small-label">{`${completedCount} DE ${stepCount} COMPLETADOS`}</span>
      </div>
      <p className="route-intro">{`${track.description} ${ROUTE_INTRO_TAIL}`}</p>
      <div className="modules">
        {track.modules.map((module, index) => (
          <details key={module.id} className="module" open={index === initiallyOpen}>
            <summary>
              <span className="module-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="module-title">
                <strong>{module.title}</strong>
                <span>{module.subtitle}</span>
              </span>
              <span className="module-count">
                {`${countCompletedSteps(module.steps, completed)}/${module.steps.length}`}
              </span>
              <span className="module-chevron" aria-hidden="true">
                +
              </span>
            </summary>
            <div className="module-steps">
              {module.steps.map((step) => (
                <div key={step.id} className="step-row">
                  <input
                    className="step-check"
                    type="checkbox"
                    aria-label={`Marcar como completado: ${step.title}`}
                    checked={completed.includes(step.id)}
                    onChange={() => onToggleStep(step.id)}
                  />
                  <button
                    className="step-title"
                    onClick={(event) => onOpenLesson(step.id, event.currentTarget)}
                  >
                    {step.title}
                    <span>{`Una sesión orientativa · ${step.minutes} min`}</span>
                  </button>
                  <button
                    className="step-open"
                    aria-label={`Abrir ${step.title}`}
                    onClick={(event) => onOpenLesson(step.id, event.currentTarget)}
                  >
                    ↗
                  </button>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
};

export default RouteModules;
