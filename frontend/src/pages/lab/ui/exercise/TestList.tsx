import type { Exercise, LabResultV1 } from '../../../../entities/exercise';
import { testStatusOf, type TestStatus } from '../../model/test-status';

const INDICATORS: Readonly<Record<TestStatus, string>> = { passed: '✓', failed: '×', pending: '○' };
const SPOKEN: Readonly<Record<TestStatus, string>> = {
  passed: 'superado',
  failed: 'falló',
  pending: 'sin resultado',
};

interface TestListProps {
  exercise: Exercise;
  result: LabResultV1 | null;
  openIds: readonly string[];
  onToggle: (testId: string, open: boolean) => void;
  onVariant: (testId: string) => void;
}

const TestList = ({ exercise, result, openIds, onToggle, onVariant }: TestListProps) => (
  <>
    <p className="test-suite-label">
      {`${exercise.tests.length} casos · abrí cada uno para ver su condición`}
    </p>
    <div className="test-list">
      {exercise.tests.map((test) => {
        const status = testStatusOf(test.id, result);
        return (
          <details
            key={test.id}
            className={`test-case ${status}`}
            open={openIds.includes(test.id)}
            onToggle={(event) => onToggle(test.id, event.currentTarget.open)}
          >
            <summary>
              <span className="test-indicator" aria-hidden="true">
                {INDICATORS[status]}
              </span>
              <span>
                {test.label}
                <span className="sr-only">{` — ${SPOKEN[status]}`}</span>
              </span>
            </summary>
            <div className="test-explanation">
              <strong>Por qué lo probamos:</strong>
              {` ${test.why}`}
              <span className="test-condition-label">Debe evaluar a true:</span>
              <code>{test.expression}</code>
              {status === 'failed' && (
                <>
                  <strong>Pista:</strong>
                  {` ${test.failure}`}
                </>
              )}
              <button className="text-button test-variant" onClick={() => onVariant(test.id)}>
                Inventar una variante ↗
              </button>
            </div>
          </details>
        );
      })}
    </div>
  </>
);

export default TestList;
