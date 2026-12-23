import { useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  applyQuestOperation,
  initialQuestState,
  type PacketState,
  type QuestExplorerInfo,
  type QuestState,
  type RobotState,
} from '../../../../entities/exercise/explorers';
import type { Exercise } from '../../../../entities/exercise';
import { withQuestExplorer, type SessionChange } from '../../model/lab-session';
import PacketView from './PacketView';
import type { QuestButtonOptions } from './QuestControls';
import RobotView from './RobotView';

interface QuestExplorerProps {
  exercise: Exercise;
  info: QuestExplorerInfo;
  state: QuestState | undefined;
  onSessionChange: SessionChange;
}

function focusAfter(same: HTMLButtonElement | undefined, panel: HTMLElement | null): void {
  const firstEnabled = [...(panel?.querySelectorAll('button') ?? [])].find(
    (control) => !control.disabled,
  );
  const replacement = same && !same.disabled ? same : firstEnabled;
  replacement?.focus({ preventScroll: true });
}

const QuestExplorer = ({ exercise, info, state, onSessionChange }: QuestExplorerProps) => {
  const panelRef = useRef<HTMLElement>(null);
  const controlsRef = useRef(new Map<string, HTMLButtonElement>());
  const current = state ?? initialQuestState(info);

  const act = (operation: string) => {
    const next = applyQuestOperation(current, info, operation);
    if (!next) return;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the next control has to be enabled before it takes the focus
    flushSync(() => onSessionChange((session) => withQuestExplorer(session, exercise.id, next)));
    focusAfter(controlsRef.current.get(operation), panelRef.current);
  };

  const button = (operation: string, label: ReactNode, options: QuestButtonOptions = {}) => (
    <button
      key={operation}
      type="button"
      className={options.className}
      aria-label={options.ariaLabel}
      aria-pressed={options.pressed}
      disabled={options.disabled}
      ref={(node) => {
        if (node) controlsRef.current.set(operation, node);
        else controlsRef.current.delete(operation);
      }}
      onClick={() => act(operation)}
    >
      {label}
    </button>
  );

  return (
    <section
      className="quest-explorer"
      aria-label="Explorador conceptual interactivo"
      ref={panelRef}
    >
      <p className="qx-model-label">
        Modelo conceptual · No ejecuta el código del editor ni acredita la misión.
      </p>
      <div>
        {info.mode === 'robot' ? (
          <RobotView state={current as RobotState} info={info} button={button} />
        ) : (
          <PacketView state={current as PacketState} info={info} button={button} />
        )}
      </div>
      <p className="qx-live" role="status" aria-live="polite" aria-atomic="true">
        {current.notice}
      </p>
    </section>
  );
};

export default QuestExplorer;
