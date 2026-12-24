import { describe, expect, it } from 'vitest';
import { twoTabWorld } from './two-tabs.fixture';

// A store merges, on writing, what another tab saved. That is not a change of this tab: sending it
// with the clock of now would beat newer versions and bring back what was taken away.
describe('what a store merges from another tab of the account', () => {
  async function opened() {
    const world = await twoTabWorld();
    const lab = await world.openTab();
    const route = await world.openTab();
    // Both tabs share the queue: either one may send what the other enqueued.
    const sent = () => [...lab.sent(), ...route.sent()];
    return { ...world, lab, route, sent };
  }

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
