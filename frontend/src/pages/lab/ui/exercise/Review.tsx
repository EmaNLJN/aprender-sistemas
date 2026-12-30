import { useState } from 'react';
import { useStore } from 'zustand';
import {
  draftOf,
  isChallenge,
  liveHint,
  reviewStateOf,
  type Exercise,
  type LabRecord,
  type LabResultV1,
  type ReviewState,
} from '../../../../entities/exercise';
import { currentProgressSync, type ProgressSync } from '../../../../features/progress-sync';
import {
  describeRunProgress,
  type ApiRunProgress,
  type ExerciseRunner,
  type RunState,
} from '../../../../features/run-exercise';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import { preformatted } from '../../lib/browser';
import { NO_OPEN_CASES, afterResult, afterToggle } from '../../model/open-cases';
import { viewOf } from '../../model/record-view';
import { testStatusOf } from '../../model/test-status';
import ChallengeCases from './ChallengeCases';
import TestList from './TestList';

interface ReviewProps {
  exercise: Exercise;
  record: LabRecord;
  running: boolean;
  runner: ExerciseRunner<ApiRunProgress>;
  onVariant: (testId: string) => void;
  onPhase: (phase: ExercisePhase) => void;
}

type FinishedState = Extract<ReviewState, { kind: 'passed' | 'partial' | 'error' }>;

interface CasePanels {
  openIds: readonly string[];
  onToggle: (testId: string, open: boolean) => void;
}

const Cases = ({
  exercise,
  result,
  openIds,
  onToggle,
  onVariant,
}: Pick<ReviewProps, 'exercise' | 'onVariant'> & CasePanels & { result: LabResultV1 | null }) =>
  isChallenge(exercise) ? (
    <ChallengeCases exercise={exercise} result={result} onVariant={onVariant} />
  ) : (
    <TestList
      exercise={exercise}
      result={result}
      openIds={openIds}
      onToggle={onToggle}
      onVariant={onVariant}
    />
  );

// Null while it runs: what comes next is compared with what was on the screen before.
function failingCases(
  exercise: Exercise,
  record: LabRecord,
  review: ReviewState,
): readonly string[] | null {
  if (review.kind === 'running') return null;
  if (review.kind !== 'partial') return [];
  const result = record.result as LabResultV1;
  return exercise.tests
    .filter((test) => testStatusOf(test.id, result) === 'failed')
    .map((test) => test.id);
}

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

const selectProgress = (state: RunState<ApiRunProgress>) =>
  state.status === 'running' ? state.progress : null;

// The three nodes stay mounted so a new progress announces once and the focus survives (A4 FR-039).
const RunningReview = ({ runner }: Pick<ReviewProps, 'runner'>) => {
  const { line, announcement, delayNotice } = describeRunProgress(
    useStore(runner.state, selectProgress),
  );
  return (
    <>
      <h3>Probemos tu hipótesis.</h3>
      <p>
        El compilador está revisando el programa. Después ejecutamos los casos del ejercicio y
        conectamos cada resultado con el concepto.
      </p>
      <p className="exercise-running">
        <span className="lab-spinner" aria-hidden="true" />{' '}
        <span id="lab-run-line" aria-live="off">
          {line}
        </span>
      </p>
      <p id="lab-run-announcement" className="sr-only">
        {announcement}
      </p>
      <p id="lab-run-delay" className="exercise-box exercise-box-sun" hidden={delayNotice === null}>
        {delayNotice}
      </p>
      <button className="exercise-quiet" onClick={() => runner.cancel()}>
        Cancelar ejecución
      </button>
    </>
  );
};

const PendingReview = ({
  exercise,
  record,
  stale,
  cases,
  onVariant,
}: Pick<ReviewProps, 'exercise' | 'record' | 'onVariant'> & {
  stale: boolean;
  cases: CasePanels;
}) => (
  <>
    <Cases exercise={exercise} result={null} {...cases} onVariant={onVariant} />
    <div className="exercise-box exercise-box-lilac">
      <h3>{stale ? 'El código cambió. Revisémoslo.' : '¿Qué queremos comprobar?'}</h3>
      <p>
        {stale
          ? 'Los resultados anteriores corresponden a otra versión. Ejecutá de nuevo para comprobar estos cambios.'
          : exercise.review.pitfall}
      </p>
    </div>
    <div className="exercise-box exercise-box-sun">
      <strong>Mientras escribís:</strong>{' '}
      <span id="lab-live-hint">{liveHint(draftOf(exercise, record), exercise)}</span>
    </div>
    <p className="exercise-note coach-scope">
      La revisión combina diagnósticos reales y explicaciones preparadas para este desafío. Las
      pruebas cubren estos casos; no garantizan todo comportamiento posible.
    </p>
  </>
);

const TransportReview = ({
  exercise,
  message,
  cases,
  onVariant,
}: Pick<ReviewProps, 'exercise' | 'onVariant'> & { message: string; cases: CasePanels }) => (
  <>
    <div className="exercise-box exercise-box-rose">
      <h3>No pude ejecutar esta vez.</h3>
      <p>
        {message || 'No llegó una respuesta del compilador. Revisá la conexión y probá de nuevo.'}
      </p>
      <p>
        Tu código sigue guardado. No se aprobaron ni desaprobaron pruebas sin ejecutarlas. Podés
        seguir con las pistas y volver a ejecutar en un rato.
      </p>
    </div>
    <Cases exercise={exercise} result={null} {...cases} onVariant={onVariant} />
  </>
);

function customStatus(result: LabResultV1): string {
  if (!result.success) return 'sin ejecutar';
  return result.customPassed ? 'superado ✓' : 'encontró una diferencia ×';
}

const CustomResult = ({ result }: { result: LabResultV1 }) =>
  result.customTest ? (
    <div className="exercise-box exercise-box-lilac">
      <strong>{`Tu caso extra: ${customStatus(result)}`}</strong>
      <code className="exercise-expression">{result.customTest}</code>
      <p>
        Este experimento es independiente de los casos del taller. Un caso extra fallido es
        información nueva: revisá tanto tu expectativa como la implementación.
      </p>
    </div>
  ) : null;

// The server counts an attempt after the run, so the line follows the engine.
function countedAttempts(sync: ProgressSync, exerciseId: string, attemptId: number | undefined) {
  const summary = sync.exerciseSummary(exerciseId);
  if (summary === null || summary.attemptCount === 0) return null;
  const includesThisRun =
    attemptId === undefined ||
    (summary.lastAttemptId !== null && summary.lastAttemptId >= attemptId);
  return includesThisRun ? summary.attemptCount : null;
}

interface AttemptsLineProps {
  sync: ProgressSync;
  exerciseId: string;
  attemptId: number | undefined;
}

const AttemptsLine = ({ sync, exerciseId, attemptId }: AttemptsLineProps) => {
  const count = useStore(sync.state, () => countedAttempts(sync, exerciseId, attemptId));
  if (count === null) return null;
  return `${count} ${count === 1 ? 'intento' : 'intentos'}. `;
};

const FinishedReview = ({
  exercise,
  record,
  review,
  cases,
  outputOpen,
  onOutputToggle,
  onVariant,
  onPhase,
}: Pick<ReviewProps, 'exercise' | 'record' | 'onVariant' | 'onPhase'> & {
  review: FinishedState;
  cases: CasePanels;
  outputOpen: boolean;
  onOutputToggle: (open: boolean) => void;
}) => {
  const result = record.result as LabResultV1;
  const { assisted } = viewOf(record);
  const complete = review.kind === 'passed';
  const { heading, detail } = finishedCopy(exercise, review);
  const sync = currentProgressSync();
  return (
    <>
      <div className={`exercise-box exercise-box-${complete ? 'mint' : 'rose'}`}>
        <h3>{heading}</h3>
        <p>{detail}</p>
        {review.kind === 'error' && (
          <p>
            <strong>Probá esto:</strong>
            {` ${review.diagnosis.action}`}
          </p>
        )}
        {complete && (
          <>
            <p>
              <strong>Una pregunta más:</strong>
              {` ${exercise.transfer}`}
            </p>
            <button className="button small" onClick={() => onPhase('reflect')}>
              Explicar lo que aprendí
            </button>
          </>
        )}
      </div>
      <Cases exercise={exercise} result={result} {...cases} onVariant={onVariant} />
      <CustomResult result={result} />
      <details
        className="exercise-fold exercise-output"
        open={outputOpen}
        onToggle={(event) => onOutputToggle(event.currentTarget.open)}
      >
        <summary>Ver la salida del compilador y del programa</summary>
        <pre>{preformatted((result.stderr || '') + '\n' + (result.stdout || ''))}</pre>
      </details>
      <p className="exercise-note coach-scope">
        {assisted && 'Práctica con solución de apoyo. '}
        {sync && <AttemptsLine sync={sync} exerciseId={exercise.id} attemptId={result.attemptId} />}
        {`Revisar es parte de aprender. La aprobación corresponde a estos ${exercise.tests.length} casos, no a una revisión completa de diseño.`}
      </p>
    </>
  );
};

const Review = ({ exercise, record, running, runner, onVariant, onPhase }: ReviewProps) => {
  const review = reviewStateOf(exercise, record, running);
  const [openCases, setOpenCases] = useState(NO_OPEN_CASES);
  const [outputOpen, setOutputOpen] = useState(false);
  const failing = failingCases(exercise, record, review);
  const shown = failing === null ? openCases : afterResult(openCases, failing);
  if (shown !== openCases) setOpenCases(shown);
  const cases: CasePanels = {
    openIds: shown.open,
    onToggle: (testId, open) => setOpenCases((previous) => afterToggle(previous, testId, open)),
  };
  if (review.kind === 'running') return <RunningReview runner={runner} />;
  if (review.kind === 'unrun' || review.kind === 'stale')
    return (
      <PendingReview
        exercise={exercise}
        record={record}
        stale={review.kind === 'stale'}
        cases={cases}
        onVariant={onVariant}
      />
    );
  if (review.kind === 'transport-failure')
    return (
      <TransportReview
        exercise={exercise}
        message={review.message}
        cases={cases}
        onVariant={onVariant}
      />
    );
  return (
    <FinishedReview
      exercise={exercise}
      record={record}
      review={review}
      cases={cases}
      outputOpen={outputOpen}
      onOutputToggle={setOutputOpen}
      onVariant={onVariant}
      onPhase={onPhase}
    />
  );
};

export default Review;
