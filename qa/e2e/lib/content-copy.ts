import type { BrowserContext, Page } from '@playwright/test';

interface WatchedWindow {
  __e2eCopySaved?: boolean[];
}

export async function watchCopySaved(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const saved: boolean[] = [];
    (window as WatchedWindow).__e2eCopySaved = saved;
    window.addEventListener('taller:content-copy-saved', (event) => {
      saved.push((event as CustomEvent<{ saved: boolean }>).detail.saved);
    });
  });
}

export async function copySaved(page: Page): Promise<boolean> {
  await page.waitForFunction(() => ((window as WatchedWindow).__e2eCopySaved?.length ?? 0) > 0);
  return page.evaluate(() => (window as WatchedWindow).__e2eCopySaved?.[0] === true);
}

export async function blockContentCopy(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new DOMException('IndexedDB is blocked', 'SecurityError');
      },
    });
  });
}

export async function blockCopyWrites(
  context: BrowserContext,
): Promise<{ dispose(): Promise<void> }> {
  return context.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
  });
}

export async function readStoredCopy(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const databases = await indexedDB.databases();
    if (!databases.some((database) => database.name === 'taller-contenido')) return null;
    return new Promise<unknown>((resolve) => {
      const opening = indexedDB.open('taller-contenido');
      opening.onerror = () => resolve(null);
      opening.onsuccess = () => {
        const database = opening.result;
        if (!database.objectStoreNames.contains('copia')) {
          database.close();
          resolve(null);
          return;
        }
        const request = database.transaction('copia').objectStore('copia').get('ultima');
        request.onsuccess = () => {
          database.close();
          resolve(request.result ?? null);
        };
        request.onerror = () => {
          database.close();
          resolve(null);
        };
      };
    });
  });
}

export async function replaceStoredCopy(page: Page, copy: unknown): Promise<void> {
  await page.evaluate(
    (record) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('taller-contenido');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction('copia', 'readwrite');
          transaction.objectStore('copia').put(record, 'ultima');
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
          transaction.onabort = () => reject(transaction.error);
        };
      }),
    copy,
  );
}
