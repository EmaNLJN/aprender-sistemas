import type { Exercise, LabResultV1 } from '../../../../entities/exercise';
import { caseStatusesOf, type TestStatus } from '../../model/test-status';

const SPOKEN: Readonly<Record<TestStatus, string>> = {
  passed: 'pasa',
  failed: 'no pasa',
  pending: 'sin resultado',
};

interface ChallengeCasesProps {
  exercise: Exercise;
  result: LabResultV1 | null;
  onVariant: (testId: string) => void;
}

const ChallengeCases = ({ exercise, result, onVariant }: ChallengeCasesProps) => {
  const statuses = caseStatusesOf(exercise.tests, result);
  const firstFailure = exercise.tests.find((_, index) => statuses[index] === 'failed');
  return (
    <>
      {firstFailure && (
        <section className="exercise-box exercise-box-rose">
          <h3>{`${firstFailure.label}: el primero que no pasa`}</h3>
          <p>{firstFailure.why}</p>
          <button className="button small secondary" onClick={() => onVariant(firstFailure.id)}>
            Usarlo como caso propio
          </button>
        </section>
      )}
      <p className="exercise-note">
        {`${exercise.tests.length} casos · sólo se muestra el primero que no pase`}
      </p>
      <ol className="exercise-case-grid" aria-label="Resultado de cada caso">
        {exercise.tests.map((test, index) => {
          const status = statuses[index];
          return (
            <li key={test.id} className={status}>
              <span aria-hidden="true">{index + 1}</span>
              <span className="sr-only">{`${test.label}: ${SPOKEN[status]}`}</span>
            </li>
          );
        })}
      </ol>
    </>
  );
};

export default ChallengeCases;
