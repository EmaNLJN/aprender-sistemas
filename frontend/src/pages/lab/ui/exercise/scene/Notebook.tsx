import type { CSSProperties, ReactNode } from 'react';

export interface Note {
  readonly key: string | number;
  readonly head: ReactNode;
  readonly text: string;
  readonly tone?: 'lit' | 'off';
  readonly current?: boolean;
}

interface NotebookProps {
  readonly label: string;
  readonly notes: readonly Note[];
  readonly columns: number;
  readonly narrow?: number;
  readonly inline?: boolean;
  // How many notes there can be, when they grow: their place is kept from the start.
  readonly most?: number;
}

const Notebook = ({
  label,
  notes,
  columns,
  narrow = columns,
  inline = false,
  most = 0,
}: NotebookProps) => (
  <ul
    aria-label={label}
    className={`exercise-notebook ${inline ? 'exercise-notebook-inline' : ''}`}
    style={{ '--columns': columns, '--narrow': narrow } as CSSProperties}
  >
    {notes.map(({ key, head, text, tone, current = false }) => (
      <li key={key} className={current ? 'current' : undefined} data-tone={tone}>
        {head !== '' && (
          <>
            <span>{head}</span>
            <span className="sr-only">: </span>
          </>
        )}
        <strong>{text}</strong>
      </li>
    ))}
    {Array.from({ length: Math.max(0, most - notes.length) }, (_, index) => (
      <li key={`spare-${index}`} className="exercise-notebook-spare" aria-hidden="true">
        {!inline && <span>–</span>}
        <strong>–</strong>
      </li>
    ))}
  </ul>
);

export default Notebook;
