import type { ApiClient } from '../../../shared/api/http';
import {
  parseCurriculumStats,
  parseOverview,
  parseQueue,
  parseRunsPage,
} from '../model/parse-usage';
import type { AdminOutcome } from '../model/types';
import type {
  CurriculumFilters,
  CurriculumStats,
  Overview,
  PeriodRequest,
  QueueStats,
  RunFilters,
  RunsPage,
  Stats,
} from '../model/usage-types';
import { decode } from './admin-endpoints';

function withQuery(path: string, params: Readonly<Record<string, string>>): string {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== ''),
  ).toString();
  return query === '' ? path : `${path}?${query}`;
}

function periodParams(period: PeriodRequest | null): Record<string, string> {
  if (period === null) return {};
  return { from: period.from, to: period.to, granularity: period.granularity };
}

export async function getOverview(
  client: ApiClient,
  period: PeriodRequest | null,
  signal: AbortSignal,
): Promise<AdminOutcome<Stats<Overview>>> {
  const path = withQuery('/api/admin/stats/overview', periodParams(period));
  return decode(await client.get(path, { signal }), parseOverview);
}

export async function getCurriculumStats(
  client: ApiClient,
  period: PeriodRequest | null,
  filters: CurriculumFilters,
  signal: AbortSignal,
): Promise<AdminOutcome<Stats<CurriculumStats>>> {
  const path = withQuery('/api/admin/stats/exercises', {
    ...periodParams(period),
    catalog: filters.catalog,
    language: filters.language,
    level: filters.level,
  });
  return decode(await client.get(path, { signal }), parseCurriculumStats);
}

export async function getQueue(
  client: ApiClient,
  signal: AbortSignal,
): Promise<AdminOutcome<QueueStats>> {
  return decode(await client.get('/api/admin/queue', { signal }), parseQueue);
}

export async function listRuns(
  client: ApiClient,
  filters: RunFilters,
  cursor: string | null,
  signal: AbortSignal,
): Promise<AdminOutcome<RunsPage>> {
  const path = withQuery('/api/admin/runs', {
    status: filters.status,
    exercise: filters.exercise.trim(),
    since: filters.since,
    cursor: cursor ?? '',
  });
  return decode(await client.get(path, { signal }), parseRunsPage);
}
