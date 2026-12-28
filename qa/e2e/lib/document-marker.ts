import type { Page } from '@playwright/test';

interface MarkedWindow {
  __e2eMarker?: true;
}

const REPLACED_WHILE_ASKING = 'Execution context was destroyed';

export async function markDocument(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as MarkedWindow).__e2eMarker = true;
  });
}

export async function documentWasReloaded(page: Page): Promise<boolean> {
  try {
    return await page.evaluate(() => !(window as MarkedWindow).__e2eMarker);
  } catch (error) {
    if (error instanceof Error && error.message.includes(REPLACED_WHILE_ASKING)) return true;
    throw error;
  }
}

export async function observeReload(page: Page, action: () => Promise<void>): Promise<boolean> {
  await markDocument(page);
  await action();
  await page.waitForLoadState('load');
  return documentWasReloaded(page);
}
