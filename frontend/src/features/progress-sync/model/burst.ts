import type { Scheduler } from './send-schedule';

// Runs on the first call at once, and once more after the pause for all the calls made during it.
export function onceABurst(scheduler: Scheduler, pauseMs: number, run: () => void): () => void {
  let waiting = false;
  let asked = false;
  function end(): void {
    waiting = false;
    if (asked) call();
  }
  function call(): void {
    if (waiting) {
      asked = true;
      return;
    }
    waiting = true;
    asked = false;
    run();
    scheduler.setTimeout(end, pauseMs);
  }
  return call;
}
