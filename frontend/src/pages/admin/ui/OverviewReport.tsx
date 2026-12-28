import { useMemo } from 'react';
import type { AccountRole } from '../../../entities/session';
import { ROLE_LABELS, STATUS_LABELS } from '../model/labels';
import {
  attemptsChart,
  attemptsSummary,
  studentsChart,
  studentsSummary,
} from '../model/overview-series';
import type { AccountStatus } from '../model/types';
import { formatCount, intervalHeading } from '../model/usage-format';
import {
  EMPTY_PERIOD,
  GRANULARITY_NOUNS,
  IMPORTED_LABEL,
  OPERATION_LABELS,
  OUTCOME_KEYS,
  OUTCOME_LABELS,
  SERIES_NOTE,
  SOURCE_CURRENT,
  SOURCE_HISTORY,
  SOURCES_HELP,
} from '../model/usage-labels';
import type {
  AccountCount,
  IntervalTotals,
  Overview,
  SeriesPoint,
  Stats,
} from '../model/usage-types';
import AggregateNotes from './AggregateNotes';
import Figures, { type FigureItem } from './Figures';
import SeriesChart from './SeriesChart';
import StatsTable, { type StatsColumn } from './StatsTable';

interface OverviewReportProps {
  readonly stats: Stats<Overview>;
  readonly busy: boolean;
}

const ROLES: readonly AccountRole[] = ['admin', 'student'];
const STATUSES: readonly AccountStatus[] = ['active', 'disabled', 'deleting'];
const SERIES_SOURCE = `Fuente: ${SOURCE_HISTORY}, salvo lo resuelto y los alumnos nuevos (${SOURCE_CURRENT}).`;

const SERIES_COLUMNS: readonly StatsColumn<SeriesPoint>[] = [
  ...OUTCOME_KEYS.map((key): StatsColumn<SeriesPoint> => ({
    header: OUTCOME_LABELS[key],
    cell: (point) => formatCount(point.attempts[key]),
  })),
  {
    header: OPERATION_LABELS.infraError,
    cell: (point) => formatCount(point.operations.infraError),
  },
  { header: OPERATION_LABELS.canceled, cell: (point) => formatCount(point.operations.canceled) },
  { header: IMPORTED_LABEL, cell: (point) => formatCount(point.importedAttempts) },
  { header: 'Resueltos en el servidor', cell: (point) => formatCount(point.firstSolves.server) },
  { header: 'Resueltos importados', cell: (point) => formatCount(point.firstSolves.imported) },
  { header: 'Alumnos nuevos', cell: (point) => formatCount(point.newStudents) },
  { header: 'Importaciones', cell: (point) => formatCount(point.imports) },
  { header: 'Alumnos que ejecutaron', cell: (point) => formatCount(point.studentsWhoRan) },
];

function countOf(
  accounts: readonly AccountCount[],
  role: AccountRole,
  status: AccountStatus,
): number {
  return accounts.find((row) => row.role === role && row.status === status)?.count ?? 0;
}

function current(label: string, value: number): FigureItem {
  return { label, value: formatCount(value), source: SOURCE_CURRENT };
}

function history(label: string, value: number): FigureItem {
  return { label, value: formatCount(value), source: SOURCE_HISTORY };
}

function accountItems(overview: Overview): FigureItem[] {
  const combinations = ROLES.flatMap((role) =>
    STATUSES.map((status) =>
      current(
        `${ROLE_LABELS[role]} · ${STATUS_LABELS[status]}`,
        countOf(overview.accounts, role, status),
      ),
    ),
  );
  return [...combinations, current('Hicieron «Borrar todo» alguna vez', overview.resetStudents)];
}

function activityItems({ activeStudents }: Overview): FigureItem[] {
  return [
    current('Activos en las últimas 24 horas', activeStudents.lastDay),
    current('Activos en los últimos 7 días', activeStudents.lastWeek),
    current('Activos en los últimos 30 días', activeStudents.lastMonth),
    current('Nunca tuvieron actividad', activeStudents.never),
  ];
}

function invitationItems({ invitations }: Overview): FigureItem[] {
  return [
    current('Pendientes', invitations.pending),
    current('Vencidas', invitations.expired),
    current('De admin, pendientes', invitations.pendingAdmin),
  ];
}

function totalItems(totals: IntervalTotals): FigureItem[] {
  return [
    ...OUTCOME_KEYS.map((key) => history(OUTCOME_LABELS[key], totals.attempts[key])),
    history(OPERATION_LABELS.infraError, totals.operations.infraError),
    history(OPERATION_LABELS.canceled, totals.operations.canceled),
    history(IMPORTED_LABEL, totals.importedAttempts),
    current('Resueltos por primera vez, en el servidor', totals.firstSolves.server),
    current('Resueltos por primera vez, importados', totals.firstSolves.imported),
    current('Alumnos nuevos', totals.newStudents),
    history('Importaciones', totals.imports),
    history(
      'Alumnos que ejecutaron (en todo el período: no es la suma de los intervalos)',
      totals.studentsWhoRan,
    ),
  ];
}

function hasAttempts({ attempts, operations, importedAttempts }: IntervalTotals): boolean {
  const outcomes = OUTCOME_KEYS.reduce((sum, key) => sum + attempts[key], 0);
  return outcomes + operations.infraError + operations.canceled + importedAttempts > 0;
}

function hasOtherFigures({ firstSolves, newStudents, imports }: IntervalTotals): boolean {
  return firstSolves.server + firstSolves.imported + newStudents + imports > 0;
}

const OverviewReport = ({ stats, busy }: OverviewReportProps) => {
  const { data, period, generatedAt } = stats;
  const { granularity } = period;
  const attempted = hasAttempts(data.totals);
  const attempts = useMemo(
    () => attemptsChart(data.series, granularity),
    [data.series, granularity],
  );
  const students = useMemo(
    () => studentsChart(data.series, granularity),
    [data.series, granularity],
  );
  return (
    <div className="usage-report" aria-busy={busy}>
      <AggregateNotes period={period} generatedAt={generatedAt} withGranularity />
      <Figures title="Cuentas" items={accountItems(data)} />
      <Figures title="Actividad" items={activityItems(data)} />
      <Figures title="Invitaciones" items={invitationItems(data)} />
      <Figures title="En el período" items={totalItems(data.totals)} />
      <p className="usage-help">{SOURCES_HELP}</p>
      {attempted ? (
        <>
          <SeriesChart chart={attempts} summary={attemptsSummary(data.series, period)} />
          <SeriesChart
            chart={students}
            summary={studentsSummary(data.series, data.totals.studentsWhoRan, period)}
          />
          <p className="usage-note">{SERIES_NOTE}</p>
        </>
      ) : (
        <p>{EMPTY_PERIOD}</p>
      )}
      {attempted || hasOtherFigures(data.totals) ? (
        <StatsTable
          title={`La serie, por ${GRANULARITY_NOUNS[granularity]}`}
          note={SERIES_SOURCE}
          rows={data.series}
          rowKey={(point) => point.start}
          rowHeader={{
            header: 'Intervalo',
            cell: (point) => intervalHeading(point.start, granularity, period.to),
          }}
          columns={SERIES_COLUMNS}
          busy={busy}
        />
      ) : null}
    </div>
  );
};

export default OverviewReport;
