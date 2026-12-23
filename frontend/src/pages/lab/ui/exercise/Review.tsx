import {
  draftOf,
  liveHint,
  reviewStateOf,
  type Exercise,
  type LabRecord,
  type LabResultV1,
  type ReviewState,
} from '../../../../entities/exercise';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import { preformatted } from '../../lib/browser';
import { viewOf } from '../../model/record-view';
import TestList from './TestList';

interface ReviewProps {
  exercise: Exercise;
  record: LabRecord;
  running: boolean;
  onCancel: () => void;
  onVariant: (testId: string) => void;
  onPhase: (phase: ExercisePhase) => void;
}

type FinishedState = Extract<ReviewState, { kind: 'passed' | 'partial' | 'error' }>;

function finishedCopy(exercise: Exercise, review: FinishedState) {
  if (review.kind === 'passed')
    return { heading: 'La idea funciona en estos casos.', detail: exercise.review.success };
  if (review.kind === 'partial')
    return {
      heading: `${review.passedCount} de ${exercise.tests.length}: encontramos algo para explorar.`,
      detail: review.failure,
    };
  return { heading: 'El programa nos dejó una pista.', detail: review.diagnosis.explanation };
}

const RunningReview = ({ onCancel }: { onCancel: () => void }) => (
  <>
    <h3>Probemos tu hipótesis.</h3>
    <p>
      El compilador está revisando el programa. Después ejecutamos los casos del ejercicio y
      conectamos cada resultado con el concepto.
    </p>
    <p className="runner-status busy">
      <span className="lab-spinner" aria-hidden="true" /> Ejecutando código real…
    </p>
    <button className="text-button" onClick={onCancel}>
      Cancelar ejecución
    </button>
  </>
);

const PendingReview = ({
  exercise,
  record,
  stale,
  onVariant,
}: Pick<ReviewProps, 'exercise' | 'record' | 'onVariant'> & { stale: boolean }) => (
  <>
    <h3>{stale ? 'El código cambió. Revisémoslo.' : '¿Qué queremos comprobar?'}</h3>
    <p>
      {stale
        ? 'Los resultados anteriores corresponden a otra versión. Ejecutá de nuevo para comprobar estos cambios.'
        : exercise.review.pitfall}
    </p>
    <TestList exercise={exercise} result={null} onVariant={onVariant} />
    <div className="coach-callout">
      <strong>Mientras escribís:</strong>{' '}
      <span id="lab-live-hint">{liveHint(draftOf(exercise, record), exercise)}</span>
    </div>
    <p className="coach-scope">
      La revisión combina diagnósticos reales y explicaciones preparadas para este desafío. Las
      pruebas cubren estos casos; no garantizan todo comportamiento posible.
    </p>
  </>
);

const TransportReview = ({
  exercise,
  message,
  onVariant,
}: Pick<ReviewProps, 'exercise' | 'onVariant'> & { message: string }) => (
  <>
    <h3 className="coach-warning">No pude ejecutar esta vez.</h3>
    <p>
      {message || 'No llegó una respuesta del compilador. Revisá la conexión y probá de nuevo.'}
    </p>
    <div className="coach-callout">
      Tu código sigue guardado. No se aprobaron ni desaprobaron pruebas sin ejecutarlas. Podés
      seguir con las pistas o copiar el programa para probarlo en el Playground.
    </div>
    <TestList exercise={exercise} result={null} onVariant={onVariant} />
  </>
);

function customStatus(result: LabResultV1): string {
  if (!result.success) return 'sin ejecutar';
  return result.customPassed ? 'superado ✓' : 'encontró una diferencia ×';
}

const CustomResult = ({ result }: { result: LabResultV1 }) =>
  result.customTest ? (
    <div className="coach-callout">
      <strong>{`Tu caso extra: ${customStatus(result)}`}</strong>
      <code className="custom-expression">{result.customTest}</code>
      <p>
        Este experimento es independiente de los tres casos del taller. Un caso extra fallido es
        información nueva: revisá tanto tu expectativa como la implementación.
      </p>
    </div>
  ) : null;

const FinishedReview = ({
  exercise,
  record,
  review,
  onVariant,
  onPhase,
}: Pick<ReviewProps, 'exercise' | 'record' | 'onVariant' | 'onPhase'> & {
  review: FinishedState;
}) => {
  const result = record.result as LabResultV1;
  const { assisted, attempts } = viewOf(record);
  const complete = review.kind === 'passed';
  const { heading, detail } = finishedCopy(exercise, review);
  return (
    <>
      <h3 className={complete ? 'coach-success' : 'coach-warning'}>{heading}</h3>
      <p>{detail}</p>
      {review.kind === 'error' && (
        <div className="coach-callout">
          <strong>Probá esto:</strong>
          {` ${review.diagnosis.action}`}
        </div>
      )}
      <TestList exercise={exercise} result={result} onVariant={onVariant} />
      <CustomResult result={result} />
      {complete && (
        <>
          <div className="coach-callout">
            <strong>Una pregunta más:</strong>
            {` ${exercise.transfer}`}
          </div>
          <button className="button small secondary" onClick={() => onPhase('reflect')}>
            Explicar lo que aprendí →
          </button>
        </>
      )}
      <details className="compiler-output">
        <summary>Ver la salida del compilador y del programa</summary>
        <pre>{preformatted((result.stderr || '') + '\n' + (result.stdout || ''))}</pre>
      </details>
      <p className="coach-scope">
        {`${assisted ? 'Práctica con solución de apoyo. ' : ''}${attempts} intento${attempts === 1 ? '' : 's'}. Revisar es parte de aprender. La aprobación corresponde a estos ${exercise.tests.length} casos, no a una revisión completa de diseño.`}
      </p>
    </>
  );
};

const Review = ({ exercise, record, running, onCancel, onVariant, onPhase }: ReviewProps) => {
  const review = reviewStateOf(exercise, record, running);
  if (review.kind === 'running') return <RunningReview onCancel={onCancel} />;
  if (review.kind === 'unrun' || review.kind === 'stale')
    return (
      <PendingReview
        exercise={exercise}
        record={record}
        stale={review.kind === 'stale'}
        onVariant={onVariant}
      />
    );
  if (review.kind === 'transport-failure')
    return <TransportReview exercise={exercise} message={review.message} onVariant={onVariant} />;
  return (
    <FinishedReview
      exercise={exercise}
      record={record}
      review={review}
      onVariant={onVariant}
      onPhase={onPhase}
    />
  );
};

export default Review;
