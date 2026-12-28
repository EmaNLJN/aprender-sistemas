import StepChevron from './StepChevron';

interface SceneHeaderProps {
  backLabel: string;
  position: number;
  total: number;
  onBack: () => void;
  onStep: (offset: 1 | -1) => void;
}

const SceneHeader = ({ backLabel, position, total, onBack, onStep }: SceneHeaderProps) => (
  <div className="exercise-scene-header">
    <button className="exercise-back" onClick={onBack}>
      {backLabel}
    </button>
    <div className="exercise-stepper">
      <button aria-label="Ejercicio anterior" disabled={position === 1} onClick={() => onStep(-1)}>
        <StepChevron direction="previous" />
      </button>
      <span>{`${position} / ${total}`}</span>
      <button
        aria-label="Ejercicio siguiente"
        disabled={position === total}
        onClick={() => onStep(1)}
      >
        <StepChevron direction="next" />
      </button>
    </div>
  </div>
);

export default SceneHeader;
