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
}

const Notebook = ({ label, notes, columns, narrow = columns, inline = false }: NotebookProps) => (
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
  </ul>
);

export default Notebook;
