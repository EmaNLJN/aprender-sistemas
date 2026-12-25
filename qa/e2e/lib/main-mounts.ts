import type { BrowserContext, Page } from '@playwright/test';

interface MainMounts {
  count: number;
  counting: boolean;
}

interface MountWindow {
  __e2eMainMounts?: MainMounts;
}

export async function watchMainMounts(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const mounts: MainMounts = { count: 0, counting: false };
    (window as MountWindow).__e2eMainMounts = mounts;
    const addsAPage = (record: MutationRecord): boolean => {
      const main = document.getElementById('main');
      if (main === null) return false;
      const added = [...record.addedNodes].filter((node) => node instanceof Element);
      if (record.target === main) return added.length > 0;
      return main.firstElementChild !== null && added.some((node) => node.contains(main));
    };
    new MutationObserver((records) => {
      if (mounts.counting && records.some(addsAPage)) mounts.count += 1;
    }).observe(document, { childList: true, subtree: true });
  });
}

export async function startCountingMounts(page: Page): Promise<void> {
  await page.evaluate(() => {
    const mounts = (window as MountWindow).__e2eMainMounts;
    if (mounts === undefined) throw new Error('watchMainMounts was not installed');
    mounts.count = 0;
    mounts.counting = true;
  });
}

export async function mountsSinceStart(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() =>
            setTimeout(() => resolve((window as MountWindow).__e2eMainMounts?.count ?? -1), 0),
          ),
        );
      }),
  );
}
