import { WEIGHTS, isLit } from './cables';

interface CableRowProps {
  readonly label: string;
  readonly number: number;
  // Tells apart the wires of two rows: «Cable de 8 de la llave».
  readonly owner?: string;
  readonly onFlip: (weight: number) => void;
}

const CableRow = ({ label, number, owner = '', onFlip }: CableRowProps) => (
  <div className="exercise-cables" role="group" aria-label={label}>
    <span className="exercise-legend" aria-hidden="true">
      {label}
    </span>
    {WEIGHTS.map((weight) => (
      <button
        key={weight}
        role="switch"
        aria-checked={isLit(number, weight)}
        aria-label={`Cable de ${weight}${owner}`}
        onClick={() => onFlip(weight)}
      >
        <span aria-hidden="true">{weight}</span>
        <strong aria-hidden="true">{isLit(number, weight) ? 1 : 0}</strong>
      </button>
    ))}
  </div>
);

export default CableRow;
