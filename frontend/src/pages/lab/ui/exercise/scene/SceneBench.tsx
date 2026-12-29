import type { ReactNode } from 'react';

interface SceneBenchProps {
  readonly status: string;
  readonly mono?: boolean;
  readonly actions: ReactNode;
  readonly children?: ReactNode;
  readonly note?: string;
}

const SceneBench = ({ status, mono = false, actions, children, note }: SceneBenchProps) => (
  <div className="exercise-bench">
    <p role="status" className={mono ? 'exercise-bench-code' : undefined}>
      {status}
    </p>
    <div className="exercise-bench-actions">{actions}</div>
    {children}
    {note !== undefined && <p className="exercise-bench-note">{note}</p>}
  </div>
);

export default SceneBench;
