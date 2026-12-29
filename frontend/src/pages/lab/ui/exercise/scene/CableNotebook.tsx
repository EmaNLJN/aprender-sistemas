import Notebook from './Notebook';
import { WEIGHTS, isLit } from './cables';

interface CableNotebookProps {
  readonly label: string;
  readonly number: number;
}

// The wires of a number that nobody can touch, one under the other with those of a `CableRow`.
const CableNotebook = ({ label, number }: CableNotebookProps) => (
  <>
    <p className="exercise-legend" aria-hidden="true">
      {label}
    </p>
    <Notebook
      label={label}
      columns={8}
      narrow={4}
      notes={WEIGHTS.map((weight) => ({
        key: weight,
        head: String(weight),
        text: isLit(number, weight) ? '1' : '0',
        tone: isLit(number, weight) ? 'lit' : undefined,
      }))}
    />
  </>
);

export default CableNotebook;
