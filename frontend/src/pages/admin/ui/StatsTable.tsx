import { useId, type ReactNode } from 'react';
import { NOTHING_TO_SHOW } from '../model/usage-labels';

export interface StatsColumn<R> {
  readonly header: string;
  cell(row: R): ReactNode;
}

interface StatsTableProps<R> {
  readonly title: string;
  // The heading outside that already says the title.
  readonly headingId?: string;
  readonly note?: string;
  readonly rows: readonly R[];
  readonly rowKey: (row: R) => string;
  readonly rowHeader: StatsColumn<R>;
  readonly columns: readonly StatsColumn<R>[];
  readonly busy?: boolean;
}

const StatsTable = <R,>({
  title,
  headingId,
  note,
  rows,
  rowKey,
  rowHeader,
  columns,
  busy = false,
}: StatsTableProps<R>) => {
  const ownHeadingId = useId();
  const titleId = headingId ?? ownHeadingId;
  return (
    <div className="usage-block">
      {headingId === undefined ? <h4 id={titleId}>{title}</h4> : null}
      {note === undefined ? null : <p className="usage-note">{note}</p>}
      {rows.length === 0 ? (
        <p className="usage-note">{NOTHING_TO_SHOW}</p>
      ) : (
        <div
          className="admin-table-scroll"
          role="region"
          tabIndex={0}
          aria-labelledby={titleId}
          aria-busy={busy}
        >
          <table aria-labelledby={titleId}>
            <thead>
              <tr>
                <th scope="col">{rowHeader.header}</th>
                {columns.map((column) => (
                  <th key={column.header} scope="col">
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={rowKey(row)}>
                  <th scope="row">{rowHeader.cell(row)}</th>
                  {columns.map((column) => (
                    <td key={column.header}>{column.cell(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default StatsTable;
