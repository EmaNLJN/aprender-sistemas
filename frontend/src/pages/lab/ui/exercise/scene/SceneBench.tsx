import type { CSSProperties, ReactNode } from 'react';

interface SceneBenchProps {
  readonly status: string;
  readonly mono?: boolean;
  readonly actions: ReactNode;
  readonly children?: ReactNode;
  readonly note?: string;
  // How many lines the longest answer takes, when it does not fit in two.
  readonly lines?: number;
  // The same for the note, when it changes.
  readonly noteLines?: number;
}

const SceneBench = ({
  status,
  mono = false,
  actions,
  children,
  note,
  lines = 2,
  noteLines = 1,
}: SceneBenchProps) => (
  <div
    className="exercise-bench"
    style={{ '--lines': lines, '--note-lines': noteLines } as CSSProperties}
  >
    <p role="status" className={mono ? 'exercise-bench-code' : undefined}>
      {status}
    </p>
    <div className="exercise-bench-actions">{actions}</div>
    {children}
    {note !== undefined && <p className="exercise-bench-note">{note}</p>}
  </div>
);

export default SceneBench;
