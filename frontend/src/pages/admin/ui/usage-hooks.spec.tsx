import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import useRunsPages, { type RunsLoader } from '../lib/use-runs-pages';
import useStatsRequest, { type StatsLoader } from '../lib/use-stats-request';
import type { AdminOutcome } from '../model/types';
import type { RunsPage } from '../model/usage-types';
import { useContentTitles } from './content-titles-context';
import { PeriodProvider, usePeriod } from './period-context';
import { deferred } from './usage-fetch';

const TIMEOUT: ApiFailure = {
  kind: 'response',
  status: 503,
  code: 'stats_timeout',
  message: 'Las estadísticas tardaron demasiado. Probá de nuevo en un rato.',
  fieldErrors: {},
  retryAfterSeconds: 30,
};

function pageWith(nextCursor: string | null): RunsPage {
  return { runs: [], nextCursor, retentionDays: 14 };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a request of the statistics', () => {
  it('asks once per loader and keeps the last answer while the next one arrives', async () => {
    const next = deferred<AdminOutcome<string>>();
    const first = vi.fn<StatsLoader<string>>(() => Promise.resolve({ ok: true, value: 'first' }));
    const second = vi.fn<StatsLoader<string>>(() => next.promise);
    const { result, rerender } = renderHook(({ load }) => useStatsRequest(load, 1), {
      initialProps: { load: first },
    });
    await waitFor(() => expect(result.current.data).toBe('first'));
    expect(result.current.loading).toBe(false);
    rerender({ load: second });
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBe('first');
    await act(async () => next.resolve({ ok: true, value: 'second' }));
    expect(result.current.data).toBe('second');
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('cancels a request that is no longer wanted and draws nothing from it', async () => {
    const late = deferred<AdminOutcome<string>>();
    const signals: AbortSignal[] = [];
    const first = vi.fn<StatsLoader<string>>((signal) => {
      signals.push(signal);
      return late.promise;
    });
    const second = vi.fn<StatsLoader<string>>(() => Promise.resolve({ ok: true, value: 'second' }));
    const { result, rerender } = renderHook(({ load }) => useStatsRequest(load, 1), {
      initialProps: { load: first },
    });
    rerender({ load: second });
    await waitFor(() => expect(result.current.data).toBe('second'));
    expect(signals[0]?.aborted).toBe(true);
    await act(async () => late.resolve({ ok: true, value: 'first' }));
    expect(result.current.data).toBe('second');
  });

  it('waits the Retry-After of a failure before letting it retry, and asks again on reload', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const load = vi.fn<StatsLoader<string>>(() => Promise.resolve({ ok: false, failure: TIMEOUT }));
    const { result } = renderHook(() => useStatsRequest(load, 1));
    await vi.waitFor(() => expect(result.current.failure).toEqual(TIMEOUT));
    expect(result.current.waiting).toBe(true);
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(result.current.waiting).toBe(false);
    act(() => result.current.reload());
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });
});

describe('the wait of a failure', () => {
  it('ends with the next answer, also when that one brings no wait', async () => {
    const lost: ApiFailure = { kind: 'network' };
    const first = vi.fn<StatsLoader<string>>(() =>
      Promise.resolve({ ok: false, failure: TIMEOUT }),
    );
    const second = vi.fn<StatsLoader<string>>(() => Promise.resolve({ ok: false, failure: lost }));
    const { result, rerender } = renderHook(({ load }) => useStatsRequest(load, 1), {
      initialProps: { load: first },
    });
    await waitFor(() => expect(result.current.waiting).toBe(true));
    rerender({ load: second });
    await waitFor(() => expect(result.current.failure).toEqual(lost));
    expect(result.current.waiting).toBe(false);
  });
});

describe('the pages of runs', () => {
  it('goes to older pages with the cursor and back to the newest, and a new loader starts over', async () => {
    const asked: string[] = [];
    const loaderFor = (filter: string) =>
      vi.fn<RunsLoader>((cursor) => {
        asked.push(`${filter}:${cursor ?? 'first'}`);
        return Promise.resolve({ ok: true, value: pageWith(cursor === null ? 'c-2' : null) });
      });
    const all = loaderFor('all');
    const { result, rerender } = renderHook(({ load }) => useRunsPages(load, 1), {
      initialProps: { load: all },
    });
    await waitFor(() => expect(result.current.data?.nextCursor).toBe('c-2'));
    expect(result.current.first).toBe(true);
    act(() => result.current.older());
    await waitFor(() => expect(result.current.data?.nextCursor).toBeNull());
    expect(result.current.first).toBe(false);
    act(() => result.current.newest());
    await waitFor(() => expect(asked).toHaveLength(3));
    rerender({ load: loaderFor('failed') });
    await waitFor(() => expect(asked).toHaveLength(4));
    expect(asked).toEqual(['all:first', 'all:c-2', 'all:first', 'failed:first']);
  });
});

describe('the contexts of the section', () => {
  it('starts without a period, shares the chosen one and exists only inside its provider', () => {
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <PeriodProvider>{children}</PeriodProvider>
    );
    const { result } = renderHook(() => usePeriod(), { wrapper });
    expect(result.current.period).toBeNull();
    act(() => result.current.choose({ from: '2026-10-01', to: '2026-10-07', granularity: 'week' }));
    expect(result.current.period).toEqual({
      from: '2026-10-01',
      to: '2026-10-07',
      granularity: 'week',
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => usePeriod())).toThrow('Falta PeriodProvider');
  });

  it('gives the ids when nobody provides the titles', () => {
    const { result } = renderHook(() => useContentTitles());
    expect(result.current.exercise('rust-01')).toBe('rust-01');
    expect(result.current.option('exercise', 'rust-01', 0)).toBe('Opción 1');
  });
});
