import { useCallback, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useForm } from 'react-hook-form';
import { useApiClient } from '../../../shared/api/http';
import { TextField, messagesOf } from '../../../shared/ui/form';
import { listStudents } from '../api/usage-endpoints';
import usePagedList from '../lib/use-paged-list';
import { STATUS_LABELS } from '../model/labels';
import { formatCount, formatInstant } from '../model/usage-format';
import { NEVER, SOURCE_CURRENT, SOURCE_HISTORY, STUDENT_SORT_OPTIONS } from '../model/usage-labels';
import type { StudentQuery, StudentRow, StudentSort } from '../model/usage-types';
import AccountUsage from './AccountUsage';
import DateField from './DateField';
import FilterSelect from './FilterSelect';
import ListView, { type ListTexts } from './ListView';
import StatsTable, { type StatsColumn } from './StatsTable';

interface StudentsViewProps {
  readonly ownId: number;
}

interface SearchValues {
  q: string;
  inactiveSince: string;
}

interface OpenedAccount {
  readonly id: number;
  readonly name: string;
  readonly opener: HTMLButtonElement;
}

type OpenUsage = (student: StudentRow, opener: HTMLButtonElement) => void;

const EVERY_STUDENT: StudentQuery = { page: 1, q: '', inactiveSince: '', sort: 'name' };
const SEARCH_TOO_LONG = 'La búsqueda puede tener hasta 80 caracteres.';
const TEXTS: ListTexts = {
  loading: 'Cargando los alumnos…',
  failed: 'No pudimos cargar los alumnos.',
  empty: 'No hay alumnos con esa búsqueda o ese filtro.',
  noun: { one: 'alumno', many: 'alumnos' },
};

const SOURCES = `Fuente: ${SOURCE_CURRENT}, salvo los intentos (${SOURCE_HISTORY}).`;

function studentColumns(onOpen: OpenUsage): readonly StatsColumn<StudentRow>[] {
  return [
    { header: 'Email', cell: (student) => student.email },
    { header: 'Estado', cell: (student) => STATUS_LABELS[student.status] },
    { header: 'Última actividad', cell: (student) => formatInstant(student.lastActivityAt, NEVER) },
    {
      header: 'Resueltos',
      cell: (student) =>
        `${formatCount(student.solved.server)} en el servidor · ${formatCount(student.solved.imported)} importados`,
    },
    { header: 'Intentos (7 días)', cell: (student) => formatCount(student.attempts.lastWeek) },
    { header: 'Intentos (30 días)', cell: (student) => formatCount(student.attempts.lastMonth) },
    { header: 'Último intento', cell: (student) => formatInstant(student.lastAttemptAt) },
    {
      header: 'Uso',
      cell: (student) => (
        <button
          type="button"
          className="button secondary small"
          onClick={(event) => onOpen(student, event.currentTarget)}
        >
          {`Ver el uso de ${student.name}`}
        </button>
      ),
    },
  ];
}

const StudentsView = ({ ownId }: StudentsViewProps) => {
  const client = useApiClient();
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [opened, setOpened] = useState<OpenedAccount | null>(null);
  const load = useCallback(
    (query: StudentQuery, signal: AbortSignal) => listStudents(client, query, signal),
    [client],
  );
  const list = usePagedList(load, EVERY_STUDENT, ownId);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SearchValues>({ defaultValues: { q: '', inactiveSince: '' } });
  const sendWith = (sort: StudentSort) =>
    handleSubmit((written) => list.search({ ...written, sort, page: 1 }));

  const back = (stale: boolean): void => {
    const opener = opened?.opener;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the list has to be shown before its button takes the focus
    flushSync(() => setOpened(null));
    if (stale) list.reload();
    opener?.focus();
  };

  const clear = (): void => {
    reset();
    list.search(EVERY_STUDENT);
  };

  return (
    <div className="usage-view">
      <div className="usage-view" hidden={opened !== null}>
        <h3 id={titleId} ref={titleRef} tabIndex={-1}>
          Alumnos
        </h3>
        <div className="admin-filters">
          <form
            className="admin-filters"
            role="search"
            noValidate
            onSubmit={(event) => void sendWith(list.query.sort)(event)}
          >
            <TextField
              label="Buscar por nombre o email"
              autoComplete="off"
              registration={register('q', { maxLength: { value: 80, message: SEARCH_TOO_LONG } })}
              messages={messagesOf(errors.q)}
            />
            <DateField
              label="Sin actividad desde"
              registration={register('inactiveSince')}
              messages={[]}
            />
            <button type="submit" className="button secondary">
              Buscar
            </button>
          </form>
          <FilterSelect
            label="Ordenar por"
            value={list.query.sort}
            options={STUDENT_SORT_OPTIONS}
            onChange={(sort) => void sendWith(sort)()}
          />
        </div>
        <ListView list={list} texts={TEXTS} titleRef={titleRef} onClear={clear}>
          {(students) => (
            <StatsTable
              title="Alumnos"
              headingId={titleId}
              note={SOURCES}
              rows={students}
              rowKey={(student) => String(student.id)}
              rowHeader={{ header: 'Nombre', cell: (student) => student.name }}
              columns={studentColumns((student, opener) =>
                setOpened({ id: student.id, name: student.name, opener }),
              )}
              busy={list.loading}
            />
          )}
        </ListView>
      </div>
      {opened === null ? null : (
        <AccountUsage
          ownId={ownId}
          userId={opened.id}
          name={opened.name}
          backLabel="Volver a Alumnos"
          onBack={back}
        />
      )}
    </div>
  );
};

export default StudentsView;
