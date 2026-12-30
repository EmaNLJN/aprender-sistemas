import { useRef, useState, useSyncExternalStore } from 'react';
import {
  draftOf,
  ensureRecord,
  isChallenge,
  labStore,
  loadSolutionPatch,
  normalizeCustomTest,
  restoreStarterPatch,
  reviewStateOf,
  type Exercise,
  type LabRecord,
} from '../../../../entities/exercise';
import {
  CODE_TOO_LONG_NOTICE,
  buildServerProgram,
  exceedsCodeLimit,
  type ApiRunProgress,
  type ExerciseRunner,
} from '../../../../features/run-exercise';
import type { HarnessHolder } from '../../../../shared/api/content';
import type { ExercisePhase } from '../../../../shared/config/url-grammar';
import { useCodeEditor } from '../../../../shared/ui/code-editor';
import { copyText } from '../../lib/copy-text';
import { saveLab } from '../../model/mission-engines';
import { viewOf } from '../../model/record-view';
import ConfirmDialog, { type Confirmation } from './ConfirmDialog';
import ChallengeBrief from './ChallengeBrief';
import CustomTestPanel from './CustomTestPanel';
import ExecutionGuide from './ExecutionGuide';
import HintsPanel from './HintsPanel';
import Review from './Review';
import SolutionPanel from './SolutionPanel';
import useReviewInView from './useReviewInView';

const DRAFT_LIMIT = 30000;
const PROGRAM_NOTE =
  'Este es el programa que el taller arma con tu borrador al ejecutar. Incluye la entrada del programa y las comprobaciones. Los números de línea del compilador corresponden a este programa completo. Al ejecutar, cada marca de prueba lleva un código propio de esa ejecución, que acá se muestra con ceros. Podés copiarlo y explorar cómo cada condición produce un resultado.';
const PROGRAM_UNAVAILABLE =
  'La vista previa no está disponible ahora: el taller todavía no mandó la plantilla del programa. Ejecutar y revisar sigue funcionando.';
const COPY_UNAVAILABLE =
  'Todavía no se puede copiar el programa completo: falta la plantilla del taller.';
const RESTORE_COPY = {
  title: '¿Volver al código inicial?',
  message:
    'Se reemplazará el borrador de este ejercicio. Tus resultados anteriores y notas se conservan.',
};
const LOAD_SOLUTION_COPY = {
  title: '¿Cargar la solución de apoyo?',
  message:
    'Reemplazará tu borrador. Probá ejecutarla y cambiar una condición para comprobar que entendiste la idea.',
};

interface CodePhaseProps {
  exercise: Exercise;
  record: LabRecord;
  runner: ExerciseRunner<ApiRunProgress>;
  running: boolean;
  runningHere: boolean;
  harness: Pick<HarnessHolder, 'current' | 'subscribe'>;
  notify: (message: string) => void;
  onPhase: (phase: ExercisePhase) => void;
}

const CodePhase = ({
  exercise,
  record,
  runner,
  running,
  runningHere,
  harness,
  notify,
  onPhase,
}: CodePhaseProps) => {
  const challenge = isChallenge(exercise);
  // The solution and the program show what the cases look for, so in a challenge they open at the end.
  const locked = challenge && reviewStateOf(exercise, record, false).kind !== 'passed';
  const languageName = exercise.language === 'rust' ? 'Rust' : 'Go';
  const runButtonRef = useRef<HTMLButtonElement>(null);
  const customPanelRef = useRef<HTMLDetailsElement>(null);
  const customInputRef = useRef<HTMLTextAreaElement>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const reviewRef = useReviewInView(runningHere);
  const templates = useSyncExternalStore(harness.subscribe, harness.current);
  const program = buildServerProgram(
    templates,
    exercise,
    draftOf(exercise, record),
    normalizeCustomTest(record.customTest),
  );

  const run = () => {
    if (runner.state.getState().status === 'running') return;
    const storedRecord = ensureRecord(labStore.getProgress(), exercise.id);
    if (exceedsCodeLimit(draftOf(exercise, storedRecord))) {
      notify(CODE_TOO_LONG_NOTICE);
      return;
    }
    void runner.run(exercise);
  };

  const copyProgram = () => {
    if (program === null) notify(COPY_UNAVAILABLE);
    else void copyText(program, notify);
  };

  const writeField = (field: 'draft' | 'customTest', value: string) => {
    ensureRecord(labStore.getProgress(), exercise.id)[field] = value;
    labStore.save();
  };

  const { hostRef, editor } = useCodeEditor({
    language: exercise.language,
    text: draftOf(exercise, record),
    maxLength: DRAFT_LIMIT,
    label: `Editor de código ${languageName}`,
    onChange: (text) => writeField('draft', text),
    onRun: () => run(),
    onEscape: () => runButtonRef.current?.focus(),
  });

  const replaceDraft = (patch: { draft: string }) => {
    Object.assign(ensureRecord(labStore.getProgress(), exercise.id), patch);
    saveLab();
    editor.replaceText(patch.draft);
    editor.focus();
  };

  const confirm = (copy: { title: string; message: string }, onConfirm: () => void) =>
    setConfirmation({
      ...copy,
      returnFocus: document.activeElement as HTMLElement | null,
      onConfirm,
    });

  const inventVariant = (testId: string) => {
    const test = exercise.tests.find((candidate) => candidate.id === testId);
    const input = customInputRef.current;
    if (!test || !input) return;
    const current = viewOf(ensureRecord(labStore.getProgress(), exercise.id));
    const hasCustom = Boolean(current.customTest.trim());
    if (!hasCustom) {
      input.value = test.expression;
      writeField('customTest', test.expression);
    }
    if (customPanelRef.current) customPanelRef.current.open = true;
    input.focus();
    input.select();
    input.scrollIntoView({ block: 'center' });
    notify(
      hasCustom
        ? 'Conservé tu caso extra. Podés editarlo o borrarlo para partir de otra prueba.'
        : 'Cambiá una entrada o expectativa y ejecutá. Tu caso extra se revisa por separado.',
    );
  };

  return (
    <>
      {challenge ? (
        <ChallengeBrief exercise={exercise} />
      ) : (
        <section className="exercise-task">
          <h2 className="sr-only">Tu misión.</h2>
          <ol>
            {exercise.instructions.map((instruction) => (
              <li key={instruction}>{instruction}</li>
            ))}
          </ol>
        </section>
      )}
      <div className="exercise-editor">
        <span className="exercise-file">
          {exercise.language === 'rust' ? 'experimento.rs' : 'experimento.go'}
        </span>
        <div ref={hostRef} />
        <div className="exercise-editor-footer">
          <span>Tab: sangría · Ctrl/⌘ + Enter: revisar · Esc: salir del editor</span>
          <span id="lab-editor-status">
            {labStore.storageAvailable() ? 'Borrador guardado' : 'Exportá para conservar'}
          </span>
        </div>
      </div>
      <HintsPanel
        exercise={exercise}
        record={record}
        runButton={
          <button
            id="lab-run"
            className="button accent"
            disabled={running}
            ref={runButtonRef}
            onClick={run}
          >
            {running ? (
              <>
                <span className="lab-spinner" aria-hidden="true" /> Revisando…
              </>
            ) : (
              'Ejecutar y revisar'
            )}
          </button>
        }
        restoreButton={
          <button
            className="exercise-quiet"
            onClick={() => confirm(RESTORE_COPY, () => replaceDraft(restoreStarterPatch(exercise)))}
          >
            Restaurar inicio
          </button>
        }
      />
      <p className="exercise-note lab-run-disclosure">
        Al ejecutar, tu código viaja al servidor del taller, que lo compila y lo ejecuta en un
        entorno aislado. Necesita conexión. El taller agrega la entrada del programa y las pruebas;
        editá las funciones del ejercicio.
      </p>
      <aside className="exercise-review" aria-label="Revisión del ejercicio">
        <h2>Tu revisor didáctico</h2>
        <span className="exercise-kicker">Compilador y casos explicados</span>
        <div id="lab-review" aria-live="polite" ref={reviewRef}>
          <Review
            exercise={exercise}
            record={record}
            running={runningHere}
            runner={runner}
            onVariant={inventVariant}
            onPhase={onPhase}
          />
        </div>
      </aside>
      <SolutionPanel
        exercise={exercise}
        locked={locked}
        onLoadSolution={() =>
          confirm(LOAD_SOLUTION_COPY, () => replaceDraft(loadSolutionPatch(exercise)))
        }
      />
      <CustomTestPanel
        exercise={exercise}
        value={viewOf(record).customTest}
        languageName={languageName}
        panelRef={customPanelRef}
        inputRef={customInputRef}
        onChange={(value) => writeField('customTest', value)}
      />
      {!locked && (
        <>
          <details className="exercise-fold exercise-program">
            <summary>Ver el programa completo y sus pruebas</summary>
            <p id="lab-program-note">{program === null ? PROGRAM_UNAVAILABLE : PROGRAM_NOTE}</p>
            <pre
              id="lab-program-source"
              tabIndex={0}
              aria-label="Programa completo con pruebas"
              translate="no"
              hidden={program === null}
            >
              {program}
            </pre>
          </details>
          <button className="exercise-quiet" onClick={copyProgram}>
            Copiar programa completo
          </button>
        </>
      )}
      {!challenge && <ExecutionGuide />}
      <div className="exercise-footer">
        <p>
          {challenge
            ? 'Cuando pasen todos, contá con tus palabras por qué tu idea alcanza.'
            : 'Que compile es el primer paso. Abrí cada prueba para entender qué comprueba y qué deja afuera.'}
        </p>
        <button className="button secondary" onClick={() => onPhase('reflect')}>
          Ponerlo en palabras
        </button>
      </div>
      {confirmation && (
        <ConfirmDialog confirmation={confirmation} onDone={() => setConfirmation(null)} />
      )}
    </>
  );
};

export default CodePhase;
