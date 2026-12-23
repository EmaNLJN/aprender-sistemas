import { describe, expect, it } from 'vitest';
import { START, fakeScheduler } from './progress-sync.fixture';
import { createSendSchedule } from './send-schedule';

// Each request is noted as the second it was made at, with «?» when it also asks with nothing to send.
function scheduled() {
  const clock = fakeScheduler();
  const made: string[] = [];
  const schedule = createSendSchedule(clock.scheduler, (asks) => {
    made.push(`${(clock.scheduler.now() - START) / 1000}${asks ? '?' : ''}`);
    schedule.requested();
  });
  return { clock, schedule, made };
}

describe('after a change (R7)', () => {
  it('waits 2 s of quiet', async () => {
    const { clock, schedule, made } = scheduled();
    schedule.afterChange();
    await clock.advance(1_500);
    schedule.afterChange();
    await clock.advance(60_000);
    expect(made).toEqual(['3.5']);
  });

  it('never waits more than 10 s from the first change not yet sent', async () => {
    const { clock, schedule, made } = scheduled();
    for (let second = 0; second < 15; second++) {
      schedule.afterChange();
      await clock.advance(1_000);
    }
    await clock.advance(60_000);
    expect(made).toEqual(['10', '16']);
  });

  it('leaves an earlier send where it is', async () => {
    const { clock, schedule, made } = scheduled();
    schedule.sendSoon();
    schedule.afterChange();
    await clock.advance(60_000);
    expect(made).toEqual(['0']);
  });
});

describe('after a failure', () => {
  it('asks again after 5, 15, 30, 60 and 60 s, and starts over after an answer', async () => {
    const { clock, schedule, made } = scheduled();
    for (const wait of [5_000, 15_000, 30_000, 60_000, 60_000]) {
      schedule.retry(null);
      await clock.advance(wait);
    }
    schedule.answered();
    schedule.retry(null);
    await clock.advance(5_000);
    expect(made).toEqual(['5?', '20?', '50?', '110?', '170?', '175?']);
  });

  it('keeps asking when a change brings the retry forward', async () => {
    const { clock, schedule, made } = scheduled();
    schedule.retry(null);
    schedule.afterChange();
    await clock.advance(60_000);
    expect(made).toEqual(['2?']);
  });

  it('takes Retry-After as a floor for whatever comes next (FR-076)', async () => {
    const { clock, schedule, made } = scheduled();
    schedule.afterChange();
    schedule.retry(30);
    schedule.afterChange();
    schedule.sendSoon();
    schedule.askSoon();
    expect(schedule.waitMs()).toBe(30_000);
    await clock.advance(29_999);
    expect(made).toEqual([]);
    await clock.advance(1);
    expect(made).toEqual(['30?']);
  });
});

describe('the limit of 60 requests a minute (FR-063)', () => {
  it('holds the next one until the first is a minute old', async () => {
    const { clock, schedule, made } = scheduled();
    for (let request = 0; request < 60; request++) schedule.requested();
    expect(schedule.waitMs()).toBe(60_000);
    schedule.postpone(false);
    await clock.advance(59_999);
    expect(made).toEqual([]);
    await clock.advance(1);
    expect(made).toEqual(['60']);
  });
});

describe('cancel', () => {
  it('forgets the pending send', async () => {
    const { clock, schedule, made } = scheduled();
    schedule.afterChange();
    schedule.cancel();
    await clock.advance(60_000);
    expect(made).toEqual([]);
    expect(clock.pending()).toBe(0);
  });
});
