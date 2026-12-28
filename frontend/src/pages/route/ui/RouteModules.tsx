import { countCompletedSteps, type GuideStep, type GuideTrack } from '../../../entities/guide';
import StepRow from './StepRow';

interface RouteModulesProps {
  track: GuideTrack;
  steps: readonly GuideStep[];
  completed: readonly string[];
  next: GuideStep | undefined;
  intro: string;
  onToggleStep: (stepId: string) => void;
  onOpenLesson: (stepId: string, opener: HTMLElement) => void;
}

const ROUTE_INTRO_TAIL =
  'Cada sesión es orientativa: podés dividirla y volver. Marcá un paso cuando puedas demostrar su resultado.';

const RouteModules = ({
  track,
  steps,
  completed,
  next,
  intro,
  onToggleStep,
  onOpenLesson,
}: RouteModulesProps) => (
  <section aria-labelledby="route-title">
    <div className="route-heading">
      <h2 id="route-title" className="section-title">
        Doce escalones, cuatro tramos
      </h2>
      <span>{`${countCompletedSteps(steps, completed)} de ${steps.length} completados`}</span>
    </div>
    <p className="route-intro">{intro}</p>
    <div className="route-modules">
      {track.modules.map((module, index) => (
        <details key={module.id} className={`module route-tone-${index % 4}`} open>
          <summary>
            <span className="route-module-title">
              <strong>{module.title}</strong>
              <span>{module.subtitle}</span>
            </span>
            <span className="route-module-count">
              {`${countCompletedSteps(module.steps, completed)}/${module.steps.length}`}
            </span>
            <span className="route-chevron" aria-hidden="true" />
          </summary>
          <ul className="route-rows">
            {module.steps.map((step) => (
              <StepRow
                key={step.id}
                step={step}
                position={steps.findIndex((item) => item.id === step.id) + 1}
                done={completed.includes(step.id)}
                isNext={step.id === next?.id}
                onToggle={onToggleStep}
                onOpenLesson={onOpenLesson}
              />
            ))}
          </ul>
        </details>
      ))}
    </div>
    <p className="route-about">{`${track.description} ${ROUTE_INTRO_TAIL}`}</p>
  </section>
);

export default RouteModules;
