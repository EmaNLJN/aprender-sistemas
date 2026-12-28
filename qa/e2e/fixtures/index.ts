import { test as base, expect } from '@playwright/test';
import { STUDENT, type PublishedAccount } from '../lib/api-contract';
import { AccountPage } from '../pages/account';
import { AccessPage } from '../pages/access';
import { AdminPage } from '../pages/admin';
import { AtlasPage } from '../pages/atlas';
import { CampaignPage } from '../pages/campaign';
import { LabPage } from '../pages/lab';
import { LibraryPage } from '../pages/library';
import { MethodPage } from '../pages/method';
import { ProgressQuestionPage } from '../pages/progress-question';
import { ProjectPage } from '../pages/project';
import { RoutePage } from '../pages/route';
import { ShellPage } from '../pages/shell';
import { SystemsPage } from '../pages/systems';
import { UsagePage } from '../pages/usage';
import { ApiDouble } from './api-double';
import { CompilerDouble } from './compiler-double';
import { openDevice, openTab, type OtherDevice, type OtherPage } from './other-page';
import { PageIssues } from './page-issues';
import { StorageControl } from './storage-control';
import { StrictNetwork } from './strict-network';

interface Options {
  sessionAccount: PublishedAccount | null;
}

interface Fixtures {
  pageIssues: PageIssues;
  strictNetwork: StrictNetwork;
  api: ApiDouble;
  compiler: CompilerDouble;
  storage: StorageControl;
  shell: ShellPage;
  lab: LabPage;
  campaign: CampaignPage;
  systems: SystemsPage;
  atlas: AtlasPage;
  route: RoutePage;
  library: LibraryPage;
  project: ProjectPage;
  method: MethodPage;
  progressQuestion: ProgressQuestionPage;
  access: AccessPage;
  account: AccountPage;
  admin: AdminPage;
  usage: UsagePage;
  otherTab: OtherPage;
  otherDevice: OtherDevice;
}

export const test = base.extend<Fixtures & Options>({
  sessionAccount: [STUDENT, { option: true }],
  pageIssues: [
    async ({ page }, use) => {
      const issues = new PageIssues(page);
      await use(issues);
      issues.assertClean();
    },
    { auto: true },
  ],
  strictNetwork: [
    async ({ context, baseURL }, use) => {
      const network = await StrictNetwork.install(context, baseURL!);
      await use(network);
      network.assertNothingBlocked();
    },
    { auto: true },
  ],
  api: [
    async ({ page, context, baseURL, sessionAccount }, use) => {
      const api = await ApiDouble.install(page, context, baseURL!, sessionAccount);
      await use(api);
      api.assertAllHandled();
    },
    { auto: true },
  ],
  compiler: async ({ api }, use) => use(new CompilerDouble(api)),
  storage: async ({ context, page, sessionAccount }, use) =>
    use(new StorageControl(context, page, sessionAccount?.id ?? null)),
  shell: async ({ page }, use) => use(new ShellPage(page)),
  lab: async ({ page }, use) => use(new LabPage(page)),
  campaign: async ({ page }, use) => use(new CampaignPage(page)),
  systems: async ({ page }, use) => use(new SystemsPage(page)),
  atlas: async ({ page }, use) => use(new AtlasPage(page)),
  route: async ({ page }, use) => use(new RoutePage(page)),
  library: async ({ page }, use) => use(new LibraryPage(page)),
  project: async ({ page }, use) => use(new ProjectPage(page)),
  method: async ({ page }, use) => use(new MethodPage(page)),
  progressQuestion: async ({ page }, use) => use(new ProgressQuestionPage(page)),
  account: async ({ page }, use) => use(new AccountPage(page)),
  admin: async ({ page, account }, use) => use(new AdminPage(page, account)),
  usage: async ({ page, admin }, use) => use(new UsagePage(page, admin)),
  access: async ({ page }, use) => use(new AccessPage(page)),
  otherTab: async ({ context, api }, use) => openTab(context, api, use),
  otherDevice: async ({ browser, api, sessionAccount }, use, testInfo) =>
    openDevice(browser, api, sessionAccount?.id ?? null, testInfo, use),
});

export { expect };
