import type { Browser, BrowserContext, Page, TestInfo } from '@playwright/test';
import type { ApiDouble } from './api-double';
import { PageIssues } from './page-issues';
import { StorageControl } from './storage-control';
import { StrictNetwork } from './strict-network';

export interface OtherPage {
  readonly page: Page;
  readonly issues: PageIssues;
}

// A second tab of the same browser: same storage and cookies, same account on the server.
export async function openTab(
  context: BrowserContext,
  api: ApiDouble,
  use: (tab: OtherPage) => Promise<void>,
): Promise<void> {
  const page = await context.newPage();
  const issues = new PageIssues(page);
  await api.serve(page);
  await use({ page, issues });
  issues.assertClean();
}

export interface OtherDevice extends OtherPage {
  readonly storage: StorageControl;
}

// Another browser signed in to the same account.
export async function openDevice(
  browser: Browser,
  api: ApiDouble,
  accountId: number | null,
  testInfo: TestInfo,
  use: (device: OtherDevice) => Promise<void>,
): Promise<void> {
  const { baseURL, locale, timezoneId, viewport } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, locale, timezoneId, viewport });
  const network = await StrictNetwork.install(context, baseURL!);
  await api.addDevice(context);
  const storage = (page: Page) => new StorageControl(context, page, accountId);
  await openTab(context, api, (tab) => use({ ...tab, storage: storage(tab.page) }));
  await context.close();
  network.assertNothingBlocked();
}
