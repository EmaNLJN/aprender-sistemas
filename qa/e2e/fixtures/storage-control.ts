import type { BrowserContext, Page } from '@playwright/test';
import type { StorageKey } from '../lib/curriculum';

interface WatchedWindow {
  __e2eStorageWrites?: string[];
}

const SYNC_RECORDS = ['copia', 'cola', 'copia-epoca'];
const TRANSLATED_WRITE = /^(set|remove) (.*)$/;
// Whose space this browser holds: a number, not progress.
const REMEMBERED_ACCOUNT = 'taller-v2-cuenta';

// Since D1c the stores live in the account space: the specs name their keys as they did in v1, and
// the records of the sync are not theirs to see (research-d1c.md, R19). The raw methods don't
// translate: they are for what is said about the real keys of the browser. None of them tells about
// the remembered account.
export class StorageControl {
  constructor(
    private readonly context: BrowserContext,
    private readonly page: Page,
    private readonly accountId: number | null,
  ) {}

  spaceKey(key: string): string {
    return this.accountId === null ? key : `taller-v2:${this.accountId}:${key}`;
  }

  private v1Name(key: string): string | null {
    const prefix = this.spaceKey('');
    if (prefix === '' || !key.startsWith(prefix)) return key;
    const name = key.slice(prefix.length);
    return SYNC_RECORDS.includes(name) ? null : name;
  }

  async seed(entries: Partial<Record<StorageKey, string>>): Promise<void> {
    await this.plant(
      'e2e-seeded',
      Object.fromEntries(
        Object.entries(entries).map(([key, text]) => [this.spaceKey(key), text as string]),
      ),
    );
  }

  async seedRaw(entries: Record<string, string>): Promise<void> {
    await this.plant('e2e-seeded-raw', entries);
  }

  private async plant(mark: string, entries: Record<string, string>): Promise<void> {
    await this.context.addInitScript(
      ([seededMark, seeded]) => {
        if (sessionStorage.getItem(seededMark)) return;
        for (const [key, text] of Object.entries(seeded)) localStorage.setItem(key, text);
        sessionStorage.setItem(seededMark, 'true');
      },
      [mark, entries] as const,
    );
  }

  async block(): Promise<void> {
    await this.context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage is blocked', 'SecurityError');
        },
      });
    });
  }

  async blockWrites(): Promise<void> {
    await this.context.addInitScript(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (this === window.localStorage)
          throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    });
  }

  async watchWrites(): Promise<void> {
    await this.context.addInitScript(() => {
      const writes: string[] = [];
      (window as WatchedWindow).__e2eStorageWrites = writes;
      const setItem = Storage.prototype.setItem;
      const removeItem = Storage.prototype.removeItem;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (this === window.localStorage) writes.push(`set ${key}`);
        return setItem.call(this, key, value);
      };
      Storage.prototype.removeItem = function (key: string) {
        if (this === window.localStorage) writes.push(`remove ${key}`);
        return removeItem.call(this, key);
      };
    });
  }

  async writes(): Promise<string[]> {
    return (await this.rawWrites()).flatMap((write) => {
      const [, kind, key = ''] = TRANSLATED_WRITE.exec(write) ?? [];
      const name = this.v1Name(key);
      return name === null ? [] : [`${kind} ${name}`];
    });
  }

  async rawWrites(): Promise<string[]> {
    const writes = await this.page.evaluate(
      () => (window as WatchedWindow).__e2eStorageWrites ?? [],
    );
    return writes.filter((write) => !write.endsWith(` ${REMEMBERED_ACCOUNT}`));
  }

  async snapshot(): Promise<Record<string, string>> {
    return Object.fromEntries(
      Object.entries(await this.rawSnapshot()).flatMap(([key, text]) => {
        const name = this.v1Name(key);
        return name === null ? [] : [[name, text]];
      }),
    );
  }

  async rawSnapshot(): Promise<Record<string, string>> {
    const snapshot = await this.page.evaluate(() =>
      Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)!])),
    );
    delete snapshot[REMEMBERED_ACCOUNT];
    return snapshot;
  }
}
