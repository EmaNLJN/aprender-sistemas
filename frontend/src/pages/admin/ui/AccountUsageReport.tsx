import { useMemo } from 'react';
import {
  activityChart,
  activitySummary,
  predictionText,
  quotaRows,
  resetSentence,
} from '../model/account-usage';
import { ROLE_LABELS, STATUS_LABELS } from '../model/labels';
import { periodSentence } from '../model/period';
import { formatCount, formatInstant, intervalHeading, yesNo } from '../model/usage-format';
import {
  GRANULARITY_NOUNS,
  IMPORTED_LABEL,
  NEVER,
  OPERATION_LABELS,
  OUTCOME_KEYS,
  OUTCOME_LABELS,
  SOURCE_CURRENT,
  SOURCE_HISTORY,
  SOURCES_HELP,
  catalogLabel,
  importSourceLabel,
  languageLabel,
} from '../model/usage-labels';
import type { AttemptBreakdown, Stats, StudentDetail } from '../model/usage-types';
import { useContentTitles } from './content-titles-context';
import ExerciseGrid from './ExerciseGrid';
import Figures, { type FigureItem } from './Figures';
import { named } from './named';
import SeriesChart from './SeriesChart';
import StatsTable from './StatsTable';

interface AccountUsageReportProps {
  readonly stats: Stats<StudentDetail>;
  readonly busy: boolean;
}

interface AttemptLine {
  readonly label: string;
  count(breakdown: AttemptBreakdown): number;
}

const ATTEMPT_LINES: readonly AttemptLine[] = [
  ...OUTCOME_KEYS.map((key): AttemptLine => ({
    label: OUTCOME_LABELS[key],
    count: (breakdown) => breakdown.attempts[key],
  })),
  { label: OPERATION_LABELS.infraError, count: (breakdown) => breakdown.operations.infraError },
  { label: OPERATION_LABELS.canceled, count: (breakdown) => breakdown.operations.canceled },
  { label: IMPORTED_LABEL, count: (breakdown) => breakdown.importedAttempts },
];

function current(label: string, count: number): FigureItem {
  return { label, value: formatCount(count), source: SOURCE_CURRENT };
}

const AccountUsageReport = ({ stats, busy }: AccountUsageReportProps) => {
  const titles = useContentTitles();
  const { data, period } = stats;
  const { account, progress, attempts, activity } = data;
  const { granularity } = period;
  const ran = activity.some((point) => point.attempts > 0);
  const chart = useMemo(() => activityChart(activity, granularity), [activity, granularity]);
  return (
    <div className="usage-report" aria-busy={busy}>
      <p className="usage-note">{periodSentence(period, true)}</p>
      <Figures
        title="Cuenta"
        items={[
          { label: 'Nombre', value: account.name },
          { label: 'Email', value: account.email },
          { label: 'Rol', value: ROLE_LABELS[account.role] },
          { label: 'Estado', value: STATUS_LABELS[account.status] },
        ]}
      />
      <Figures
        title="Progreso"
        items={[
          {
            label: 'Última actividad',
            value: formatInstant(progress.lastActivityAt, NEVER),
            source: SOURCE_CURRENT,
          },
        ]}
      />
      <p>{resetSentence(progress)}</p>
      <StatsTable
        title="Importaciones"
        rows={data.imports}
        rowKey={(entry) => `${entry.importedAt}-${entry.epoch}`}
        rowHeader={{ header: 'Fecha', cell: (entry) => formatInstant(entry.importedAt) }}
        columns={[
          { header: 'Origen', cell: (entry) => importSourceLabel(entry.source) },
          { header: 'Época', cell: (entry) => formatCount(entry.epoch) },
        ]}
      />
      <StatsTable
        title="Resueltos por catálogo"
        note={`Fuente: ${SOURCE_CURRENT}.`}
        rows={data.solvedByCatalog}
        rowKey={(row) => `${row.catalog}-${row.language}`}
        rowHeader={{
          header: 'Catálogo',
          cell: (row) => `${catalogLabel(row.catalog)} · ${languageLabel(row.language)}`,
        }}
        columns={[
          { header: 'En el servidor', cell: (row) => formatCount(row.server) },
          { header: 'Importados', cell: (row) => formatCount(row.imported) },
        ]}
      />
      <StatsTable
        title="Intentos"
        note={`Fuente: ${SOURCE_HISTORY}.`}
        rows={ATTEMPT_LINES}
        rowKey={(line) => line.label}
        rowHeader={{ header: 'Resultado', cell: (line) => line.label }}
        columns={[
          { header: 'En el período', cell: (line) => formatCount(line.count(attempts.inPeriod)) },
          { header: 'En total', cell: (line) => formatCount(line.count(attempts.total)) },
        ]}
      />
      <p className="usage-help">{SOURCES_HELP}</p>
      {ran ? (
        <>
          <SeriesChart chart={chart} summary={activitySummary(activity, period)} />
          <StatsTable
            title={`La actividad, por ${GRANULARITY_NOUNS[granularity]}`}
            note={`Fuente: ${SOURCE_HISTORY}.`}
            rows={activity}
            rowKey={(point) => point.start}
            rowHeader={{
              header: 'Intervalo',
              cell: (point) => intervalHeading(point.start, granularity, period.to),
            }}
            columns={[{ header: 'Intentos', cell: (point) => formatCount(point.attempts) }]}
          />
        </>
      ) : (
        <div className="usage-block">
          <h4>{chart.title}</h4>
          <p className="usage-note">{activitySummary(activity, period)}</p>
        </div>
      )}
      <div className="usage-block">
        <h4>Cuotas de las últimas 24 horas</h4>
        <ul className="usage-distribution">
          {quotaRows(data.quota).map((row) => {
            const text = `${formatCount(row.used)} de ${formatCount(row.limit)}`;
            return (
              <li key={row.label}>
                <span>{`${row.label}: ${text}`}</span>
                <meter
                  min={0}
                  max={row.limit}
                  value={row.used}
                  aria-label={`${row.label}: ${text}`}
                />
              </li>
            );
          })}
        </ul>
      </div>
      <ExerciseGrid rows={data.exercises} busy={busy} />
      <StatsTable
        title="Campaña"
        note={`Fuente: ${SOURCE_CURRENT}.`}
        rows={data.campaign.checkpoints}
        rowKey={(row) => row.worldId}
        rowHeader={{
          header: 'Mundo',
          cell: (row) => named(titles.world(row.worldId), row.worldId),
        }}
        columns={[
          { header: 'Checkpoint', cell: (row) => predictionText(row.answered, row.passed) },
          { header: 'Aprobado el', cell: (row) => formatInstant(row.passedAt) },
        ]}
      />
      <Figures
        title="Sellos"
        items={[current('Ejercicios sellados', data.campaign.sealedExercises)]}
      />
      <StatsTable
        title="Talleres de Sistemas"
        note={`Fuente: ${SOURCE_CURRENT}.`}
        rows={data.workshops}
        rowKey={(row) => `${row.workshopId}-${row.language}`}
        rowHeader={{
          header: 'Taller',
          cell: (row) => named(titles.workshop(row.workshopId), row.workshopId),
        }}
        columns={[
          { header: 'Lenguaje', cell: (row) => languageLabel(row.language) },
          { header: 'Código sellado', cell: (row) => yesNo(row.codeSealed) },
          {
            header: 'Predicción',
            cell: (row) => predictionText(row.predictionAnswered, row.predictionCorrect),
          },
          { header: 'Etapas marcadas', cell: (row) => formatCount(row.stepsMarked) },
          { header: 'Objetivos observados', cell: (row) => formatCount(row.objectivesObserved) },
        ]}
      />
      <Figures
        title="Recorrido"
        items={[
          current('Pasos', data.route.steps),
          current('Hitos', data.route.milestones),
          current('Favoritos', data.route.favorites),
          current('Preguntas respondidas', data.route.quizAnswered),
        ]}
      />
    </div>
  );
};

export default AccountUsageReport;
