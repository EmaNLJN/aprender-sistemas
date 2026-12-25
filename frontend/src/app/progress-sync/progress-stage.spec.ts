import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProgressStage } from './progress-stage';

const ACCOUNT = 41;

function stageWith(boot: () => Promise<void>, accountId: number | null = ACCOUNT) {
  const drawn: string[] = [];
  const booted: number[] = [];
  const bindWithoutAccount = vi.fn();
  const stage = createProgressStage({
    accountId: () => accountId,
    boot: (userId) => {
      booted.push(userId);
      return boot();
    },
    view: { showLoading: () => drawn.push('loading'), clear: () => drawn.push('clear') },
    bindWithoutAccount,
  });
  return { stage, drawn, booted, bindWithoutAccount };
}

function pendingBoot() {
  let finish: () => void = () => undefined;
  const boot = () => new Promise<void>((resolve) => (finish = resolve));
  return { boot, finish: () => finish() };
}

describe('progressStage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('draws nothing when the progress arrives soon', async () => {
    const { stage, drawn, booted } = stageWith(() => Promise.resolve());

    await stage.run();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(booted).toEqual([ACCOUNT]);
    expect(drawn).toEqual([]);
  });

  it('says that the progress is loading while the server takes its time, and then clears it', async () => {
    const { boot, finish } = pendingBoot();
    const { stage, drawn } = stageWith(boot);

    const running = stage.run();
    await vi.advanceTimersByTimeAsync(399);
    expect(drawn).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(drawn).toEqual(['loading']);
    finish();
    await running;

    expect(drawn).toEqual(['loading', 'clear']);
  });

  it('lets the views start when the progress could not be prepared', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { stage, bindWithoutAccount } = stageWith(() => Promise.reject(new Error('broken')));

    await expect(stage.run()).resolves.toBeUndefined();

    expect(logged).toHaveBeenCalledOnce();
    expect(bindWithoutAccount).toHaveBeenCalledOnce();
  });

  it('keeps the stores out of the browser without an account', async () => {
    const { stage, booted, bindWithoutAccount } = stageWith(() => Promise.resolve(), null);

    await stage.run();

    expect(booted).toEqual([]);
    expect(bindWithoutAccount).toHaveBeenCalledOnce();
  });

  it('leaves the binding of the engine when it could be prepared', async () => {
    const { stage, bindWithoutAccount } = stageWith(() => Promise.resolve());

    await stage.run();

    expect(bindWithoutAccount).not.toHaveBeenCalled();
  });
});
