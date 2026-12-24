import { describe, expect, it, vi } from 'vitest';
import type { SendOutcome, SyncEnvelope } from '../../features/progress-sync/api/sync-transport';
import { upToDate } from '../../features/progress-sync/model/progress-sync.fixture';
import {
  exerciseRowFactory,
  photoFactory,
} from '../../features/progress-sync/model/server-rows.factory';
import { emptyAreas, type ProgressAreas } from '../../features/progress-sync/model/server-rows';
import { twoTabWorld } from './two-tabs.fixture';

const T1 = '2026-10-28T12:00:30.000Z';

async function opened() {
  const world = await twoTabWorld();
  const lab = await world.openTab();
  const route = await world.openTab();
  // Both tabs share the queue: either one may send what the other enqueued.
  const sent = () => [...lab.sent(), ...route.sent()];
  return { ...world, lab, route, sent };
}

// The next request of either tab is answered with these rows.
function answerWith(tabs: Awaited<ReturnType<typeof opened>>, areas: Partial<ProgressAreas>) {
  const answer = (envelope: SyncEnvelope): SendOutcome => {
    const outcome = upToDate(envelope);
    if (outcome.kind !== 'answered') return outcome;
    const response = { ...outcome.response, revision: 5, changes: { ...emptyAreas(), ...areas } };
    return { ...outcome, response };
  };
  tabs.lab.network.sends.push(answer);
  tabs.route.network.sends.push(answer);
}

const FAVORITE_TAKEN_AWAY: Partial<ProgressAreas> = {
  route: {
    marks: [{ kind: 'favorite', itemKey: 'rust-100', marked: false, at: T1, revision: 5 }],
    quiz: [],
    notes: [],
  },
};

// A store merges, on writing, what another tab saved. That is not a change of this tab: sending it
// with the clock of now would beat newer versions and bring back what was taken away.
describe('what a store merges from another tab of the account', () => {
  it('is not sent again by the tab that merged it, which shows it', async () => {
    const { lab, route, advance, sent } = await opened();
    lab.edit('rust-05', { draft: 'fn de_la_otra() {}' });
    await advance(5_000);

    route.edit('rust-07', { hints: 1 });
    await advance(5_000);

    expect(sent().map((operation) => operation.type)).toEqual(['exercise.draft', 'exercise.hints']);
    expect(route.lab.getProgress().records['rust-05']?.draft).toBe('fn de_la_otra() {}');
  });

  it('keeps what this tab wrote in the same save', async () => {
    const { lab, route, advance, sent } = await opened();
    lab.edit('rust-05', { draft: 'fn de_la_otra() {}' });
    route.edit('rust-07', { hints: 2 });
    await advance(5_000);

    expect(sent()).toContainEqual(
      expect.objectContaining({ type: 'exercise.hints', exerciseId: 'rust-07', revealed: 2 }),
    );
    expect(sent().filter((operation) => operation.type === 'exercise.draft')).toHaveLength(1);
  });

  it('does not send back a favorite the other tab took away', async () => {
    const { lab, route, advance, sent } = await opened();
    lab.route.toggleMark('favorites', 'rust-100');
    await advance(5_000);
    route.route.toggleMark('milestones', 'rust-memory');
    await advance(5_000);
    lab.route.toggleMark('favorites', 'rust-100');
    await advance(5_000);

    route.route.toggleMark('milestones', 'go-memory');
    await advance(5_000);

    const favorites = sent().filter(
      (operation) => operation.type === 'route.mark' && operation.kind === 'favorite',
    );
    expect(favorites).toMatchObject([{ marked: true }, { marked: false }]);
  });

  it('stops showing what the other tab took away and has not sent yet', async () => {
    const { lab, route, advance } = await opened();
    lab.route.toggleMark('favorites', 'rust-100');
    await advance(5_000);
    route.route.toggleMark('milestones', 'rust-memory');
    await advance(5_000);
    lab.route.toggleMark('favorites', 'rust-100');
    await advance(0);

    route.route.toggleMark('milestones', 'go-memory');
    await advance(0);

    expect(route.route.getProgress().favorites).toEqual([]);
  });
});

describe('when another tab of the account changed the space', () => {
  it('shows its change without asking the server', async () => {
    const { lab, route } = await opened();
    lab.edit('rust-05', { draft: 'fn de_la_otra() {}' });

    route.engine.onSpaceChanged();

    expect(route.lab.getProgress().records['rust-05']?.draft).toBe('fn de_la_otra() {}');
    expect(route.network.calls.reads).toHaveLength(1);
    expect(route.engine.state.getState()).toMatchObject({ status: 'pending', unsentCount: 1 });
  });

  it('is up to date once the other tab sent what this one queued', async () => {
    const tabs = await opened();
    const { lab, route, advance } = tabs;
    const row = exerciseRowFactory.build({ exerciseId: 'rust-07', hintsRevealed: 1, revision: 5 });
    answerWith(tabs, { exercises: [row] });
    route.edit('rust-07', { hints: 1 });
    await lab.engine.flushNow();

    route.engine.onSpaceChanged();

    expect(route.engine.state.getState()).toMatchObject({ status: 'synced', unsentCount: 0 });
    await advance(60_000);
    expect(route.sent()).toEqual([]);
  });

  it('writes nothing when nothing changed, so two tabs cannot answer each other forever', async () => {
    const { lab, route, backing } = await opened();
    lab.edit('rust-05', { draft: 'fn a() {}' });
    route.engine.onSpaceChanged();
    const write = vi.spyOn(backing, 'setItem');
    const rerender = vi.fn();
    route.engine.state.subscribe(rerender);

    route.engine.onSpaceChanged();

    expect(write).not.toHaveBeenCalled();
    expect(rerender).not.toHaveBeenCalled();
  });

  it('looks before showing itself again, even just after talking to the server', async () => {
    const { lab, route } = await opened();
    lab.edit('rust-05', { draft: 'fn de_la_otra() {}' });

    route.engine.onVisible();

    expect(route.lab.getProgress().records['rust-05']?.draft).toBe('fn de_la_otra() {}');
  });

  it('looks before sending: it asks from the revision the other tab already knows', async () => {
    const tabs = await opened();
    const { lab, route, advance } = tabs;
    answerWith(tabs, {});
    lab.edit('rust-05', { draft: 'fn a() {}' });
    await lab.engine.flushNow();

    route.edit('rust-07', { hints: 1 });
    await route.engine.flushNow();
    await advance(10_000);

    expect(route.network.calls.sends.map((envelope) => envelope.knownRevision)).toEqual([5]);
  });

  // Nothing is notified for a store this tab never opened: what is there was written by another one.
  it('does not take as its own what another tab wrote in a view this one never opened', async () => {
    const { lab, route, backing, advance, sent } = await opened();
    const record = {
      observed: [],
      code: false,
      predicted: false,
      answer: null,
      steps: [],
      note: 'x',
    };
    backing.setItem(
      'taller-v2:41:taller-systems-v1',
      JSON.stringify({ version: 1, records: { 'rust:ws-cache': record } }),
    );
    lab.edit('rust-05', { draft: 'fn a() {}' });

    route.engine.onSpaceChanged();
    await advance(10_000);

    expect(sent().map((operation) => operation.type)).toEqual(['exercise.draft']);
  });

  it('writes the rows over a stale text that a store merges while showing them', async () => {
    const tabs = await opened();
    const { route, lab, backing } = tabs;
    route.route.toggleMark('favorites', 'rust-100');
    await route.engine.flushNow();
    const stale = backing.getItem('taller-v2:41:taller-learning-v1')!;
    answerWith(tabs, FAVORITE_TAKEN_AWAY);
    lab.edit('rust-05', { draft: 'fn a() {}' });
    await lab.engine.flushNow();
    backing.setItem(
      'taller-v2:41:taller-learning-v1',
      stale.replace('"minutes":25', '"minutes":45'),
    );

    route.engine.onSpaceChanged();

    expect(route.route.getProgress().favorites).toEqual([]);
  });

  it('shows the blank state when that tab deleted everything', async () => {
    const { lab, route } = await opened();
    route.edit('rust-07', { hints: 1 });
    await route.engine.flushNow();
    lab.network.reads.push({
      kind: 'photo',
      photo: photoFactory.build({ epoch: 2 }),
      etag: null,
    });
    lab.engine.beginOwnReset();
    lab.lab.reset();
    await lab.engine.afterOwnReset();

    route.engine.onSpaceChanged();

    expect(route.lab.getProgress().records).toEqual({});
    expect(route.sent()).toHaveLength(1);
  });
});

describe('opening the workshop with the storage of the browser full', () => {
  it('sends nothing: what stops being readable is not a change of the student', async () => {
    const { openTab, advance, backing } = await twoTabWorld();
    const earlier = await openTab();
    earlier.route.toggleMark('completed', 'rust-first-session');
    await earlier.engine.flushNow();
    backing.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };

    const tab = await openTab({ photoRevision: 3 });
    await advance(10_000);

    expect(tab.engine.state.getState().mode).toBe('blocked');
    expect(tab.sent()).toEqual([]);
  });
});
