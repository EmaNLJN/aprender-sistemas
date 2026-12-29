import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as playgrounds from './playground';

// What already arrived is kept for the next exercise, so each test starts with a page just opened.
async function freshHook() {
  vi.resetModules();
  return (await import('./use-playgrounds')).default;
}

describe('usePlaygrounds', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('has nothing until the scenes arrive', async () => {
    const usePlaygrounds = await freshHook();
    const { result } = renderHook(() => usePlaygrounds(() => Promise.resolve(playgrounds)));
    expect(result.current).toBeNull();

    await waitFor(() => expect(result.current).toBe(playgrounds));
  });

  it('does not ask for them again in the next exercise', async () => {
    const usePlaygrounds = await freshHook();
    const load = vi.fn(() => Promise.resolve(playgrounds));
    const first = renderHook(() => usePlaygrounds(load));
    await waitFor(() => expect(first.result.current).toBe(playgrounds));

    const second = renderHook(() => usePlaygrounds(load));

    expect(second.result.current).toBe(playgrounds);
    expect(load).toHaveBeenCalledOnce();
  });

  it('goes on without them when they do not arrive', async () => {
    const usePlaygrounds = await freshHook();
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() =>
      usePlaygrounds(() => Promise.reject(new Error('no network'))),
    );

    await waitFor(() => expect(report).toHaveBeenCalledOnce());

    expect(result.current).toBeNull();
  });
});
