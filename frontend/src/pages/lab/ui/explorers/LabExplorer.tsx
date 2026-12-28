import { useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  FIRST_STEP_NOTICE,
  applyLabExplorerOperation,
  chooseLabExplorerOption,
  genericContract,
  type LabExplorerKind,
  type LabExplorerState,
} from '../../../../entities/exercise/explorers';
import { withLabExplorer, type SessionChange } from '../../model/lab-session';

interface LabExplorerProps {
  kind: LabExplorerKind;
  language: string;
  state: LabExplorerState;
  onSessionChange: SessionChange;
}

interface ModeProps {
  rust: boolean;
  state: LabExplorerState;
  button: (operation: string, label: ReactNode, disabled?: boolean, pressed?: boolean) => ReactNode;
}

const POINTER_CAVEATS = {
  rust: 'Este dibujo usa i32, que es Copy, y préstamos sucesivos. Un raw pointer no obtiene estas garantías: dereferenciarlo exige un bloque unsafe y demostrar validez, alineación y reglas de aliasing. Box posee; Rc comparte propiedad; RefCell comprueba préstamos en ejecución.',
  go: 'Go pasa argumentos por valor, incluso los punteros: se copia la dirección, no el objeto apuntado. El recolector evita liberar objetos todavía alcanzables; no evita carreras entre goroutines.',
};
const GENERIC_CAVEATS = {
  rust: 'Este ejemplo usa enteros y String; no generaliza Ord a todos los números: f64 no implementa Ord. Los traits expresan comportamientos y sus leyes también importan.',
  go: 'El ~ incluye tipos cuyo tipo subyacente coincide. Slices y maps no cumplen comparable. Un conjunto de tipos restringe qué argumentos acepta la función; no convierte sus valores.',
};

const PointerMode = ({ rust, state, button }: ModeProps) => (
  <>
    <p className="exercise-kicker">Minilab · alias o copia</p>
    <h3>Dos nombres. ¿Un mismo lugar?</h3>
    <p>
      {`Modelo de un entero: copiá el valor o accedé al original a través de ${rust ? 'una referencia mutable' : 'un puntero'}. Cada botón incrementa en uno.`}
    </p>
    <div className="exercise-pointers">
      <div className="exercise-pointer">
        <span>original</span>
        <strong>{state.value}</strong>
        <small>celda A</small>
      </div>
      <div className="exercise-pointer-route">
        <code>{rust ? '&mut original' : '&original'}</code>
        <span>→ celda A</span>
      </div>
      <div className="exercise-pointer independent">
        <span>copia</span>
        <strong>{state.copy}</strong>
        <small>celda B</small>
      </div>
    </div>
    <div className="exercise-explorer-actions">
      {button('pointer-copy', 'Modificar copia +1')}
      {button('pointer-ref', rust ? 'Modificar por &mut +1' : 'Modificar por *p +1')}
      {button('reset', 'Reiniciar')}
    </div>
    <div className="exercise-explanation" role="status">
      {state.notice === FIRST_STEP_NOTICE
        ? 'Una copia de este entero es independiente. Un acceso indirecto permite modificar el mismo dato original.'
        : state.notice}
    </div>
    <p className="exercise-note">
      {`${rust ? POINTER_CAVEATS.rust : POINTER_CAVEATS.go} Es un modelo conceptual, no una inspección de memoria real.`}
    </p>
  </>
);

const BUFFER_SLOTS = ['first', 'second'];

const ChannelSlots = ({ state }: { state: LabExplorerState }) =>
  state.capacity ? (
    BUFFER_SLOTS.slice(0, state.capacity).map((slot, index) => (
      <i key={slot} className={`exercise-slot ${index < state.queue.length ? 'filled' : ''}`}>
        {index < state.queue.length ? '●' : '·'}
      </i>
    ))
  ) : (
    <span className="exercise-rendezvous">encuentro</span>
  );

const ChannelMode = ({ rust, state, button }: ModeProps) => (
  <>
    <p className="exercise-kicker">Minilab · coordiná dos participantes</p>
    <h3>¿Quién está esperando a quién?</h3>
    <p>
      {`Probá enviar antes de recibir y después invertí el orden. Modelamos ${rust ? 'sync_channel' : 'un channel de Go'} con capacidad 0 o 2; no modelamos el planificador completo.`}
    </p>
    <div className="exercise-explorer-actions" role="group" aria-label="Capacidad del canal">
      {button('capacity-0', 'Sin buffer', false, state.capacity === 0)}
      {button('capacity-2', 'Buffer de 2', false, state.capacity === 2)}
    </div>
    <div className="exercise-channel">
      <div className={`exercise-actor ${state.sender ? 'blocked' : ''}`}>
        <strong>Productor</strong>
        <span>{state.sender ? 'esperando envío' : 'listo para enviar'}</span>
      </div>
      <div className="exercise-pipe">
        <span aria-hidden="true">→</span>
        <div>
          <ChannelSlots state={state} />
        </div>
        <span aria-hidden="true">→</span>
      </div>
      <div className={`exercise-actor ${state.receiver ? 'blocked' : ''}`}>
        <strong>Consumidor</strong>
        <span>{state.receiver ? 'esperando recepción' : 'listo para recibir'}</span>
      </div>
    </div>
    <div className="exercise-explorer-actions">
      {button('send', 'Paso del productor', state.sender)}
      {button('receive', 'Paso del consumidor', state.receiver)}
      {button('reset', 'Reiniciar')}
    </div>
    <div className="exercise-explanation" role="status">
      {state.notice}
      <br />
      <strong>{`${state.delivered} mensajes entregados.`}</strong>
    </div>
    <p className="exercise-note">
      Un buffer permite desacoplar algunos envíos, pero también puede llenarse. Concurrencia no
      implica paralelismo. Este modelo explica espera y coordinación; un test que pasa no demuestra
      ausencia de carreras o deadlocks.
    </p>
  </>
);

interface GenericModeProps {
  rust: boolean;
  language: string;
  state: LabExplorerState;
  onChoose: (field: 'constraint' | 'type', select: HTMLSelectElement) => void;
}

const GenericMode = ({ rust, language, state, onChoose }: GenericModeProps) => {
  const { valid, constraintName } = genericContract(state.constraint, state.type, language);
  return (
    <>
      <p className="exercise-kicker">Minilab · el contrato del tipo</p>
      <h3>¿Este tipo puede entrar?</h3>
      <p>
        Una función genérica promete usar ciertas operaciones. Elegí una necesidad y un tipo: la
        restricción se verifica antes de ejecutar.
      </p>
      <div className="exercise-generic-controls">
        <label>
          La función necesita
          <select
            value={state.constraint}
            onChange={(event) => onChoose('constraint', event.currentTarget)}
          >
            <option value="ordered">Comparar orden</option>
            <option value="comparable">Comparar igualdad</option>
            {rust && <option value="display">Mostrar con Display</option>}
          </select>
        </label>
        <label>
          Le pasás
          <select value={state.type} onChange={(event) => onChoose('type', event.currentTarget)}>
            <option value="int">Entero</option>
            <option value="string">Texto</option>
            <option value="record">{rust ? 'Struct sin derives' : 'Struct { ID int }'}</option>
          </select>
        </label>
      </div>
      <div className={`exercise-gate ${valid ? 'accepted' : 'rejected'}`}>
        <code>{constraintName}</code>
        <span aria-hidden="true">→</span>
        <strong>{valid ? 'El contrato se cumple ✓' : 'Falta cumplir el contrato ×'}</strong>
      </div>
      <div className="exercise-explanation" role="status">
        {valid
          ? 'Este tipo admite las operaciones que esta restricción permite. La función puede usarlas sin conocer un valor específico.'
          : rust
            ? 'Un struct no implementa automáticamente Ord, Eq o Display. Necesitás implementar el trait o derivarlo si ese trait lo admite y sus campos cumplen las restricciones.'
            : 'Un struct con un campo int es comparable, pero no pertenece al conjunto ~int | ~string. La igualdad no implica que exista un orden con <.'}
      </div>
      <p className="exercise-note">
        {`${rust ? GENERIC_CAVEATS.rust : GENERIC_CAVEATS.go} Cambiá después el código real para observar el diagnóstico del compilador.`}
      </p>
    </>
  );
};

const LabExplorer = ({ kind, language, state, onSessionChange }: LabExplorerProps) => {
  const buttonsRef = useRef(new Map<string, HTMLButtonElement>());
  const rust = language === 'rust';

  const act = (operation: string) => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the next control has to be enabled before it takes the focus
    flushSync(() =>
      onSessionChange((session) =>
        withLabExplorer(session, applyLabExplorerOperation(session.labExplorer, operation)),
      ),
    );
    const same = buttonsRef.current.get(operation);
    const next =
      same && !same.disabled
        ? same
        : buttonsRef.current.get(operation === 'send' ? 'receive' : 'send');
    next?.focus({ preventScroll: true });
  };

  const choose = (field: 'constraint' | 'type', select: HTMLSelectElement) => {
    const value = select.value;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the select keeps the focus on the drawn result
    flushSync(() =>
      onSessionChange((session) =>
        withLabExplorer(session, chooseLabExplorerOption(session.labExplorer, field, value)),
      ),
    );
    select.focus();
  };

  const button = (operation: string, label: ReactNode, disabled = false, pressed?: boolean) => (
    <button
      key={operation}
      disabled={disabled}
      aria-pressed={pressed}
      ref={(node) => {
        if (node) buttonsRef.current.set(operation, node);
        else buttonsRef.current.delete(operation);
      }}
      onClick={() => act(operation)}
    >
      {label}
    </button>
  );

  return (
    <section id="lab-special-explorer" className="lab-explorer exercise-explorer">
      {kind === 'pointer' && <PointerMode rust={rust} state={state} button={button} />}
      {kind === 'channel' && <ChannelMode rust={rust} state={state} button={button} />}
      {kind === 'generic' && (
        <GenericMode rust={rust} language={language} state={state} onChoose={choose} />
      )}
    </section>
  );
};

export default LabExplorer;
