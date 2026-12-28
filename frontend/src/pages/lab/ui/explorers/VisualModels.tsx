import type { Exercise } from '../../../../entities/exercise';
import {
  advanceFlow,
  changeSliceView,
  chooseOwnership,
  resetSlices,
  toggleSliceCopy,
  type OwnershipOperation,
  type SessionChange,
  type VisualModels,
} from '../../model/lab-session';

const OWNERSHIP_OPERATIONS: readonly (readonly [OwnershipOperation, string])[] = [
  ['create', 'Crear'],
  ['move', 'Mover'],
  ['borrow', 'Prestar'],
  ['clone', 'Clonar'],
];

const OWNERSHIP_EXPLANATIONS: Readonly<Record<OwnershipOperation, string>> = {
  create:
    'origen posee el String. Cuando su dueño termina, se liberan sus recursos, salvo que la propiedad se haya transferido.',
  move: 'destino pasa a poseer el String. origen ya no puede usarse. Se transfiere la propiedad; no se duplica el contenido del String.',
  borrow:
    'referencia lee el String sin tomar su propiedad. origen sigue siendo el dueño. Mientras ese préstamo compartido siga en uso, no puede haber un préstamo mutable incompatible.',
  clone:
    'destino posee un String independiente. Los dos dueños pueden usarse; clonar String copia su contenido y tiene un costo.',
};

interface ModelProps {
  visual: VisualModels;
  onSessionChange: SessionChange;
}

export const OwnershipModel = ({ visual, onSessionChange }: ModelProps) => {
  const operation = visual.ownership;
  return (
    <section className="lab-explorer exercise-explorer">
      <h3>Mové la idea, no solo el código.</h3>
      <p>
        Modelo conceptual: un String llamado origen. Probá cada operación y mirá quién puede usar
        sus datos.
      </p>
      <div className="exercise-explorer-actions" role="group" aria-label="Operación de ownership">
        {OWNERSHIP_OPERATIONS.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={operation === id}
            onClick={() => onSessionChange((session) => chooseOwnership(session, id))}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="lab-memory-visual">
        <div className="exercise-memory">
          <div>
            <div className={`exercise-binding ${operation === 'move' ? 'moved' : ''}`}>
              origen<span>{operation === 'move' ? 'ya movido' : 'dueño'}</span>
            </div>
            {operation !== 'create' && (
              <div className="exercise-binding">
                {operation === 'borrow' ? 'referencia' : 'destino'}
                <span>{operation === 'borrow' ? '&String · lectura' : 'dueño'}</span>
              </div>
            )}
          </div>
          <div className="exercise-memory-arrow" aria-hidden="true">
            →
          </div>
          <div>
            <div className="exercise-value">"hola"</div>
            {operation === 'clone' && <div className="exercise-value">"hola" · copia</div>}
          </div>
        </div>
        <div className="exercise-explanation" role="status">
          {OWNERSHIP_EXPLANATIONS[operation]}
        </div>
      </div>
    </section>
  );
};

const SLICE_CELLS = ['first', 'second', 'third'];

export const SliceModel = ({ visual, onSessionChange }: ModelProps) => {
  const original = [10, visual.sliceOriginal, 30];
  const view = [visual.sliceView, 30];
  return (
    <section className="lab-explorer exercise-explorer">
      <h3>Dos slices, ¿los mismos datos?</h3>
      <p>
        Modelo conceptual: vista := original[1:]. Cambiá un valor o hacé una copia independiente
        antes de modificarlo.
      </p>
      <div className="exercise-explorer-actions">
        <button aria-pressed={visual.sliceCopied} onClick={() => onSessionChange(toggleSliceCopy)}>
          {visual.sliceCopied ? 'Volver a compartir' : 'Copia independiente'}
        </button>
        <button onClick={() => onSessionChange(changeSliceView)}>vista[0] += 1</button>
        <button onClick={() => onSessionChange(resetSlices)}>Reiniciar</button>
      </div>
      <div id="lab-slice-visual">
        <div className="exercise-slice-row">
          <span className="exercise-slice-label">original</span>
          {original.map((value, index) => (
            <span
              key={SLICE_CELLS[index]}
              className={`exercise-slice-cell ${index > 0 && !visual.sliceCopied ? 'shared' : ''}`}
            >
              {value}
            </span>
          ))}
        </div>
        <div className="exercise-slice-row">
          <span className="exercise-slice-label">vista</span>
          {view.map((value, index) => (
            <span
              key={SLICE_CELLS[index]}
              className={`exercise-slice-cell ${visual.sliceCopied ? 'independent' : 'shared'}`}
            >
              {value}
            </span>
          ))}
        </div>
        <div className="exercise-explanation" role="status">
          {visual.sliceCopied
            ? 'La copia tiene su propio arreglo de respaldo. Cambiar un elemento de vista ya no cambia original. El slice y los datos que referencia son cosas distintas.'
            : 'Los dos slices comparten parte del arreglo de respaldo. Modificar vista[0] cambia el mismo elemento que original[1]. Crear otro slice no copió los elementos.'}
        </div>
      </div>
    </section>
  );
};

export const FlowModel = ({
  exercise,
  visual,
  onSessionChange,
}: ModelProps & { exercise: Exercise }) => {
  const steps: readonly (readonly [string, string])[] = [
    ['Entrada', '¿Qué recibe esta función? Incluí un caso vacío o límite.'],
    ['Decisión', exercise.why],
    ['Resultado', exercise.tests[0].why],
  ];
  return (
    <section className="lab-explorer exercise-explorer">
      <h3>Seguí el razonamiento.</h3>
      <p>
        Usá este pequeño recorrido para conectar una entrada con la decisión que toma tu programa.
      </p>
      <div id="lab-flow">
        <div className="exercise-flow">
          {steps.map(([label, text], index) => (
            <div
              key={label}
              className={`exercise-flow-step ${visual.flow === index ? 'active' : ''}`}
            >
              <span>{`0${index + 1}`}</span>
              <div>
                <strong>{label}</strong>
                {visual.flow === index && (
                  <>
                    <br />
                    {text}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="exercise-explorer-actions">
        <button onClick={() => onSessionChange(advanceFlow)}>
          {visual.flow < 2 ? 'Siguiente paso' : 'Volver al inicio'}
        </button>
      </div>
    </section>
  );
};
