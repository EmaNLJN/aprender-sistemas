import { useRef, useState, useSyncExternalStore } from 'react';
import {
  draftOf,
  ensureRecord,
  labStore,
  loadSolutionPatch,
  normalizeCustomTest,
  restoreStarterPatch,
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
import CustomTestPanel from './CustomTestPanel';
import ExecutionGuide from './ExecutionGuide';
import HintsPanel from './HintsPanel';
import Review from './Review';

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
  const languageName = exercise.language === 'rust' ? 'Rust' : 'Go';
  const runButtonRef = useRef<HTMLButtonElement>(null);
  const customPanelRef = useRef<HTMLDetailsElement>(null);
  const customInputRef = useRef<HTMLTextAreaElement>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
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
    initialText: draftOf(exercise, record),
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
      <ExecutionGuide />
      <div className="lab-workbench">
        <div>
          <section className="lab-task">
            <h2>Tu misión.</h2>
            <ol>
              {exercise.instructions.map((instruction) => (
                <li key={instruction}>{instruction}</li>
              ))}
            </ol>
          </section>
          <div className="editor-shell">
            <div className="editor-toolbar">
              <span className="editor-file">
                {exercise.language === 'rust' ? 'experimento.rs' : 'experimento.go'}
              </span>
              <button
                onClick={() =>
                  confirm(RESTORE_COPY, () => replaceDraft(restoreStarterPatch(exercise)))
                }
              >
                Restaurar inicio ↺
              </button>
            </div>
            <div className="editor-wrapper cm-enhanced" ref={hostRef} />
            <div className="editor-footer">
              <span>Tab: sangría · Ctrl/⌘ + Enter: revisar · Esc: salir del editor</span>
              <span id="lab-editor-status">
                {labStore.storageAvailable() ? 'Borrador guardado' : 'Exportá para conservar'}
              </span>
            </div>
          </div>
          <div className="lab-run-bar">
            <button
              id="lab-run"
              className="button"
              disabled={running}
              ref={runButtonRef}
              onClick={run}
            >
              {running ? (
                <>
                  <span className="lab-spinner" aria-hidden="true" /> Revisando…
                </>
              ) : (
                '▷ Ejecutar y revisar'
              )}
            </button>
            <button className="text-button" onClick={copyProgram}>
              Copiar programa completo ↗
            </button>
          </div>
          <p className="lab-run-disclosure">
            {'Al ejecutar, se envía este código al '}
            <a
              href={
                exercise.language === 'rust'
                  ? 'https://play.rust-lang.org/'
                  : 'https://go.dev/play/'
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              {`Playground oficial de ${languageName}`}
            </a>
            . Necesita conexión. El taller agrega la entrada del programa y las pruebas; editá las
            funciones del ejercicio.
          </p>
          <details className="lab-program-preview">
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
          <CustomTestPanel
            exercise={exercise}
            initialValue={viewOf(record).customTest}
            languageName={languageName}
            panelRef={customPanelRef}
            inputRef={customInputRef}
            onChange={(value) => writeField('customTest', value)}
          />
          <HintsPanel
            exercise={exercise}
            record={record}
            onLoadSolution={() =>
              confirm(LOAD_SOLUTION_COPY, () => replaceDraft(loadSolutionPatch(exercise)))
            }
          />
        </div>
        <aside className="lab-coach" aria-label="Revisión del ejercicio">
          <div className="coach-heading">
            <div className="coach-avatar" aria-hidden="true">
              [?]
            </div>
            <div>
              <h2>Tu revisor didáctico</h2>
              <span>COMPILADOR + CASOS EXPLICADOS</span>
            </div>
          </div>
          <div className="coach-content" id="lab-review" aria-live="polite">
            <Review
              exercise={exercise}
              record={record}
              running={runningHere}
              onCancel={() => runner.cancel()}
              onVariant={inventVariant}
              onPhase={onPhase}
            />
          </div>
        </aside>
      </div>
      <div className="lab-phase-footer">
        <p>
          Que compile es el primer paso. Abrí cada prueba para entender qué comprueba y qué deja
          afuera.
        </p>
        <button className="button secondary" onClick={() => onPhase('reflect')}>
          Ponerlo en palabras →
        </button>
      </div>
      {confirmation && (
        <ConfirmDialog confirmation={confirmation} onDone={() => setConfirmation(null)} />
      )}
    </>
  );
};

export default CodePhase;
