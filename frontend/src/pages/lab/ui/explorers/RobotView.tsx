import type { QuestExplorerInfo, RobotState } from '../../../../entities/exercise/explorers';
import { QuestPrediction, type QuestButton } from './QuestControls';

const RobotIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path
      d="M24 6v6M19 6h10M11 18h26v23H11zM6 24h5m26 0h5"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <circle cx="19" cy="26" r="2.5" fill="currentColor" />
    <circle cx="29" cy="26" r="2.5" fill="currentColor" />
    <path d="M18 34h12" stroke="currentColor" strokeWidth="3" />
  </svg>
);

const CELLS = [2, 1, 0].flatMap((y) => [0, 1, 2].map((x) => ({ x, y })));

const RobotCell = ({ state, x, y }: { state: RobotState; x: number; y: number }) => {
  const here = state.x === x && state.y === y;
  const goal = x === 2 && y === 2;
  return (
    <div className={`qx-cell ${here ? 'qx-here' : ''} ${goal ? 'qx-goal' : ''}`}>
      <span className="qx-coordinate">{`${x},${y}`}</span>
      {here ? (
        <RobotIcon />
      ) : goal ? (
        <span className="qx-beacon">✦</span>
      ) : (
        <span className="qx-dot">·</span>
      )}
      {here && goal && <span className="qx-arrival">Llegaste</span>}
    </div>
  );
};

const RobotLog = ({ state }: { state: RobotState }) =>
  state.logs.length ? (
    <ol className="qx-log" start={state.logs[0].step}>
      {state.logs.map((entry) => (
        <li key={entry.step}>
          <strong>{entry.summary}</strong>
          <span>{entry.why}</span>
        </li>
      ))}
    </ol>
  ) : (
    <p className="qx-empty-log">
      El registro va a mostrar primero la propuesta y después por qué se acepta o rechaza.
    </p>
  );

const RobotGoal = ({ state }: { state: RobotState }) => {
  if (state.x === 2 && state.y === 2) {
    return <p className="qx-goal-message">✦ Baliza alcanzada. La traza explica cómo llegaste.</p>;
  }
  if (state.energy === 0) {
    return (
      <p className="qx-goal-message">
        Batería agotada. Podés probar otra orden para observar que el estado se conserva.
      </p>
    );
  }
  return null;
};

interface RobotViewProps {
  state: RobotState;
  info: QuestExplorerInfo;
  button: QuestButton;
}

const RobotView = ({ state, info, button }: RobotViewProps) => (
  <>
    <div className="qx-heading">
      <p className="exercise-kicker">Explorador · estados y decisiones</p>
      <h3>Un paso. Una decisión.</h3>
      <p>
        Llegá a la baliza con cuatro movimientos. Los bordes son paredes: chocar no cambia la
        posición ni consume batería.
      </p>
    </div>
    <div className="qx-robot-layout">
      <div>
        <div
          className="qx-grid"
          role="img"
          aria-label={`Hangar de 3 por 3. Robot en x ${state.x}, y ${state.y}. Baliza en x 2, y 2. Norte aumenta y; este aumenta x.`}
        >
          <div className="qx-cells" aria-hidden="true">
            {CELLS.map(({ x, y }) => (
              <RobotCell key={`${x},${y}`} state={state} x={x} y={y} />
            ))}
          </div>
        </div>
        <p className="qx-grid-caption">Norte ↑ · Este → · Coordenadas (x,y)</p>
        <div className="qx-direction-pad" role="group" aria-label="Mover el robot un paso">
          {button('move-N', 'Norte', {
            className: 'qx-north',
            ariaLabel: 'Ir al norte: sumar uno a y',
          })}
          {button('move-O', 'Oeste', {
            className: 'qx-west',
            ariaLabel: 'Ir al oeste: restar uno a x',
          })}
          {button('move-S', 'Sur', {
            className: 'qx-south',
            ariaLabel: 'Ir al sur: restar uno a y',
          })}
          {button('move-E', 'Este', {
            className: 'qx-east',
            ariaLabel: 'Ir al este: sumar uno a x',
          })}
        </div>
      </div>
      <div>
        <dl className="qx-stats">
          <div>
            <dt>Posición</dt>
            <dd>{`(${state.x},${state.y})`}</dd>
          </div>
          <div>
            <dt>Batería</dt>
            <dd>{`${state.energy}/${state.initialEnergy}`}</dd>
          </div>
          <div>
            <dt>Pasos aceptados</dt>
            <dd>{state.moves}</dd>
          </div>
        </dl>
        <meter
          className="qx-battery"
          min={0}
          max={state.initialEnergy}
          value={state.energy}
          aria-label={`Batería restante: ${state.energy} de ${state.initialEnergy}`}
        >
          {state.energy}
        </meter>
        <div className="qx-rule">
          <strong>Proponer → validar → confirmar</strong>
          <p>Solo si 0 ≤ x,y ≤ 2 y batería &gt; 0, se actualizan juntas posición y energía.</p>
        </div>
        <div
          className="qx-actions"
          role="group"
          aria-label="Reiniciar el tablero con una batería inicial"
        >
          {[2, 4, 6].map((energy) =>
            button(`battery-${energy}`, `Reiniciar · ${energy} de batería`, {
              pressed: state.initialEnergy === energy,
            }),
          )}
        </div>
        <RobotGoal state={state} />
      </div>
    </div>
    <details className="qx-history" open>
      <summary>Traza de decisiones · últimos 6 intentos</summary>
      <RobotLog state={state} />
    </details>
    <QuestPrediction
      prediction={state.prediction}
      question="en (0,0), con batería 4, intentás O. ¿Qué queda?"
      options={['(0,0), batería 4', '(0,0), batería 3', '(-1,0), batería 3']}
      answer={0}
      explanation="La posición candidata es (-1,0), fuera del hangar. Se rechaza antes de modificar posición o energía."
      button={button}
    />
    <p className="qx-scope">
      {info.language === 'go'
        ? 'Variante visual compartida: usa N/S/E/O y bordes. El jefe Go-103 usa F/R en un espacio sin estos bordes, y se detiene ante F sin energía. El contrato del editor manda.'
        : 'La grilla y batería corresponden al modelo de Rust-103. Rust-101 solo transforma coordenadas y Rust-102 valida un inventario: comparten la idea de decidir antes de modificar el estado.'}
    </p>
  </>
);

export default RobotView;
