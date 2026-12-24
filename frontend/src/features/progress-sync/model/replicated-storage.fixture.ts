// `localStorage` as the processes of two tabs see it: each one reads its own view and writes there
// at once, and hears of the others' writes later, in the order they reached the browser. A read, the
// other tab's write and only then this tab's write lose the other one.
import type { EnumerableStorage } from './account-space';

interface Write {
  readonly from: number;
  readonly order: number;
  readonly key: string;
  readonly value: string | null;
}

// `later` says when each write arrives; without it they wait for `deliver`.
export function replicatedStorage(
  tabs: number,
  heard: (tab: number, key: string) => void,
  later?: (arrive: () => void) => void,
) {
  const views = Array.from({ length: tabs }, () => new Map<string, string>());
  // The order of the last write of each key each tab made itself: nothing older replaces it.
  const ownOrder = Array.from({ length: tabs }, () => new Map<string, number>());
  const travelling: Write[] = [];
  let order = 0;

  function put(view: Map<string, string>, key: string, value: string | null): void {
    if (value === null) view.delete(key);
    else view.set(key, value);
  }

  function view(tab: number): EnumerableStorage {
    const mine = views[tab] as Map<string, string>;
    const write = (key: string, value: string | null): void => {
      order += 1;
      put(mine, key, value);
      ownOrder[tab]?.set(key, order);
      travelling.push({ from: tab, order, key, value });
      later?.(() => deliver(1));
    };
    return {
      get length() {
        return mine.size;
      },
      key: (position) => [...mine.keys()][position] ?? null,
      getItem: (key) => mine.get(key) ?? null,
      setItem: (key, value) => write(key, value),
      removeItem: (key) => write(key, null),
    };
  }

  // Delivers the oldest `count` writes still travelling.
  function deliver(count = travelling.length): void {
    for (const write of travelling.splice(0, count)) {
      views.forEach((other, tab) => {
        if (write.order < (ownOrder[tab]?.get(write.key) ?? 0)) return;
        put(other, write.key, write.value);
        if (tab !== write.from) heard(tab, write.key);
      });
    }
  }

  return { view, deliver };
}
