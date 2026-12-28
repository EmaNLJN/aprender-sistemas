import type { Exercise, LabResultV1 } from '../../../../entities/exercise';
import { testStatusOf, type TestStatus } from '../../model/test-status';

const SHOWN: Readonly<Record<TestStatus, string>> = {
  passed: 'pasa',
  failed: 'no pasa',
  pending: '',
};
const SPOKEN: Readonly<Record<TestStatus, string>> = {
  passed: 'superado',
  failed: 'falló',
  pending: 'sin resultado',
};

const TestDoor = () => (
  <svg className="exercise-door" viewBox="0 0 26 30" width="26" height="30" aria-hidden="true">
    <path className="exercise-door-frame" d="M1 30V13a12 12 0 0 1 24 0v17Z" />
    <path className="exercise-door-inside" d="M5 30V14a8 8 0 0 1 16 0v16Z" />
  </svg>
);

interface TestListProps {
  exercise: Exercise;
  result: LabResultV1 | null;
  openIds: readonly string[];
  onToggle: (testId: string, open: boolean) => void;
  onVariant: (testId: string) => void;
}

const TestList = ({ exercise, result, openIds, onToggle, onVariant }: TestListProps) => (
  <>
    <p className="exercise-note">
      {`${exercise.tests.length} casos · abrí cada uno para ver su condición`}
    </p>
    <div className="exercise-tests">
      {exercise.tests.map((test) => {
        const status = testStatusOf(test.id, result);
        return (
          <details
            key={test.id}
            className={`exercise-test ${status}`}
            open={openIds.includes(test.id)}
            onToggle={(event) => onToggle(test.id, event.currentTarget.open)}
          >
            <summary>
              <TestDoor />
              <span>
                {test.label}
                <span className="sr-only">{` — ${SPOKEN[status]}`}</span>
              </span>
              <span className="exercise-test-state" aria-hidden="true">
                {SHOWN[status]}
              </span>
            </summary>
            <div className="exercise-test-why">
              <strong>Por qué lo probamos:</strong>
              {` ${test.why}`}
              <span className="exercise-test-label">Debe evaluar a true:</span>
              <code>{test.expression}</code>
              {status === 'failed' && (
                <>
                  <strong>Pista:</strong>
                  {` ${test.failure}`}
                </>
              )}
              <button className="button small secondary" onClick={() => onVariant(test.id)}>
                Inventar una variante
              </button>
            </div>
          </details>
        );
      })}
    </div>
  </>
);

export default TestList;
