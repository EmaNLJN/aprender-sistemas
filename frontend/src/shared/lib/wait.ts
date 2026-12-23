const MINIMUM_RETRY_MS = 1_000;

export function retryDelayMs(retryAfterSeconds: number): number {
  return Math.max(MINIMUM_RETRY_MS, retryAfterSeconds * 1000);
}

export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish);
  });
}
