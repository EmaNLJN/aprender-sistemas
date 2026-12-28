import type { GuideStep } from '../../../entities/guide';

interface StepRowProps {
  step: GuideStep;
  position: number;
  done: boolean;
  isNext: boolean;
  onToggle: (stepId: string) => void;
  onOpenLesson: (stepId: string, opener: HTMLElement) => void;
}

function stateLabel(done: boolean, isNext: boolean): string | null {
  if (done) return 'Hecho';
  return isNext ? 'Sigue' : null;
}

const StepRow = ({ step, position, done, isNext, onToggle, onOpenLesson }: StepRowProps) => {
  const state = stateLabel(done, isNext);
  return (
    <li className={isNext ? 'route-row is-next' : 'route-row'}>
      <label className="route-check">
        <input
          className="step-check"
          type="checkbox"
          aria-label={`Marcar como completado: ${step.title}`}
          checked={done}
          onChange={() => onToggle(step.id)}
        />
      </label>
      <span className="route-number" aria-hidden="true">
        {position}
      </span>
      <button
        className="route-step-title"
        onClick={(event) => onOpenLesson(step.id, event.currentTarget)}
      >
        {step.title}
        <span>{`Una sesión orientativa · ${step.minutes} min`}</span>
      </button>
      {state === null ? null : <span className="route-state">{state}</span>}
      <button
        className="route-open"
        aria-label={`Abrir ${step.title}`}
        onClick={(event) => onOpenLesson(step.id, event.currentTarget)}
      >
        Abrir
      </button>
    </li>
  );
};

export default StepRow;
