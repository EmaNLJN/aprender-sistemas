import type { BrowserContext, Page, Route } from '@playwright/test';
import { expect, test } from '../fixtures';
import type { AccountProgress } from '../fixtures/account-progress';
import type { StorageControl } from '../fixtures/storage-control';
import { STUDENT, errorBody } from '../lib/api-contract';
import type { ExerciseUnderTest } from '../lib/compiler-results';
import { copySaved, watchCopySaved } from '../lib/content-copy';
import { PORTION_PATHS, isPortion } from '../lib/content-portions';
import { curriculumIds, routeMilestoneIds } from '../lib/curriculum';
import { urls } from '../lib/urls';
import { AccessPage } from '../pages/access';
import { CampaignPage } from '../pages/campaign';
import { LabPage } from '../pages/lab';
import { MethodPage } from '../pages/method';
import { ProjectPage } from '../pages/project';
import { ShellPage } from '../pages/shell';

const NEXT_VERSION = 'b'.repeat(32);
const CHOICE = `taller-v2-compartida:${STUDENT.id}`;
const AT = '2026-03-04T05:06:07.000Z';
const MILESTONES = ['Un lugar para guardar cosas', 'Tu programa entiende comandos'] as const;
const REFLECTION = 'La firma es un contrato: el caso cero lo rompe si sumo una constante.';
const DRAFT = '// una hora de trabajo en la primera pestaña';
const NOTE = 'una nota que escribí sin conexión';
// The send waits two seconds after the last keystroke; a second tab adds its own.
const SENT = { timeout: 10_000 };
const WORLD = 'rust-world-1';
const RUST_102: ExerciseUnderTest = {
  id: 'rust-102',
  language: 'rust',
  testIds: ['t1', 't2', 't3'],
};
const RUST_102_ANSWER = { index: 1, option: 'Rechazar y conservar 250' };

async function accountKeys(storage: StorageControl): Promise<string[]> {
  const space = storage.spaceKey('');
  return Object.keys(await storage.rawSnapshot()).filter((key) => key.startsWith(space));
}

function reflectionOf(account: AccountProgress): unknown {
  return account.row('exercises', 'rust-01')?.reflection?.text;
}

function markOf(account: AccountProgress, itemKey: string): unknown {
  return account.row('route.marks', 'milestone', itemKey)?.marked;
}

function noteOf(account: AccountProgress): unknown {
  return account.row('route.notes', 'rust', 'learned')?.body;
}

async function typeAtTheEnd(page: Page, key: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type(key);
}

test.describe('the same account in two tabs', () => {
  test('a reflection written in one tab shows in the other, and a key there keeps it', async ({
    lab,
    api,
    page,
    otherTab,
  }) => {
    const account = api.progressOf(STUDENT.id);
    const otherLab = new LabPage(otherTab.page);
    await page.goto(urls.exercise('rust-01', 'reflect'));
    await expect(lab.reflectionBox()).toBeVisible();
    await otherTab.page.goto(urls.exercise('rust-01', 'reflect'));
    await expect(otherLab.reflectionBox()).toBeVisible();

    await lab.reflectionBox().pressSequentially(REFLECTION);
    await expect.poll(() => reflectionOf(account), SENT).toBe(REFLECTION);
    await expect(otherLab.reflectionBox()).toHaveValue(REFLECTION);

    await otherLab.reflectionBox().click();
    await typeAtTheEnd(otherTab.page, 'z');
    await expect.poll(() => reflectionOf(account), SENT).toBe(`${REFLECTION}z`);
    await expect(lab.reflectionBox()).toHaveValue(`${REFLECTION}z`);
  });

  test('code written in one tab shows in the editor of the other, and a key there keeps it', async ({
    lab,
    api,
    page,
    otherTab,
  }) => {
    const account = api.progressOf(STUDENT.id);
    const draft = () => account.row('drafts', 'rust-01')?.code;
    const otherLab = new LabPage(otherTab.page);
    await page.goto(urls.exercise('rust-01', 'code'));
    await expect(lab.editor('rust')).toBeVisible();
    await otherTab.page.goto(urls.exercise('rust-01', 'code'));
    await expect(otherLab.editor('rust')).toBeVisible();

    await lab.writeDraft('rust', DRAFT);
    await expect.poll(draft, SENT).toBe(DRAFT);
    await expect(otherLab.editor('rust')).toHaveText(DRAFT);

    await otherLab.editor('rust').click();
    await typeAtTheEnd(otherTab.page, 'z');
    await expect.poll(draft, SENT).toBe(`${DRAFT}z`);
    await expect(lab.editor('rust')).toHaveText(`${DRAFT}z`);
  });

  test('«Salir» in one tab takes the other to the sign-in and leaves nothing of the account', async ({
    shell,
    access,
    account,
    api,
    storage,
    otherTab,
  }) => {
    const otherProject = new ProjectPage(otherTab.page);
    await shell.goto(urls.view('proyecto'));
    await new ShellPage(otherTab.page).goto(urls.view('proyecto'));
    await otherProject.milestone(MILESTONES[0]).click();
    await expect.poll(() => markOf(api.progressOf(STUDENT.id), 'rust-memory'), SENT).toBe(true);

    await account.open();
    await account.signOut();

    const otherAccess = new AccessPage(otherTab.page);
    await expect(otherAccess.heading('Ingresá al taller')).toBeVisible();
    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await expect.poll(() => accountKeys(storage)).toEqual([]);
  });

  test('«Salir» in one tab takes the other to the sign-in also while it is still opening', async ({
    account,
    api,
    storage,
    page,
    otherTab,
  }) => {
    await page.goto(urls.view('proyecto'));
    await account.open();
    // Another version, so the second tab waits for the portions instead of opening with the copy.
    api.contentVersion = NEXT_VERSION;
    const guideAsked = otherTab.page.waitForRequest((request) =>
      isPortion('guide')(new URL(request.url())),
    );
    await otherTab.page.route(isPortion('guide'), () => new Promise(() => undefined));
    await otherTab.page.goto(urls.view('proyecto'));
    await guideAsked;

    await account.signOut();

    await expect(new AccessPage(otherTab.page).heading('Ingresá al taller')).toBeVisible();
    expect(await accountKeys(storage)).toEqual([]);
  });

  test('after choosing the shared computer, writing in the other tab brings no key back', async ({
    shell,
    account,
    api,
    storage,
    otherTab,
  }) => {
    const otherMethod = new MethodPage(otherTab.page);
    await shell.goto(urls.view('proyecto'));
    await new ShellPage(otherTab.page).goto(urls.view('metodo'));
    await account.open();
    await account.sharedComputer().click();
    await account.button('Activar y borrar').click();
    await expect(account.sharedComputer()).toBeChecked();

    await otherMethod.learnedNote.pressSequentially(NOTE);
    await expect.poll(() => noteOf(api.progressOf(STUDENT.id)), SENT).toBe(NOTE);
    expect(await accountKeys(storage)).toEqual([]);
    expect((await storage.rawSnapshot())[CHOICE]).toBe('1');
  });
});

test.describe('the same account in two tabs of a shared computer', () => {
  test.beforeEach(async ({ storage }) => {
    await storage.seedRaw({ [CHOICE]: '1' });
  });

  test('a reflection written in one tab shows in the other, and a key there keeps it', async ({
    lab,
    api,
    page,
    otherTab,
  }) => {
    const account = api.progressOf(STUDENT.id);
    const otherLab = new LabPage(otherTab.page);
    await page.goto(urls.exercise('rust-01', 'reflect'));
    await expect(lab.reflectionBox()).toBeVisible();
    await otherTab.page.goto(urls.exercise('rust-01', 'reflect'));
    await expect(otherLab.reflectionBox()).toBeVisible();

    await lab.reflectionBox().pressSequentially(REFLECTION);
    await expect.poll(() => reflectionOf(account), SENT).toBe(REFLECTION);
    await expect(otherLab.reflectionBox()).toHaveValue(REFLECTION, SENT);

    await otherLab.reflectionBox().click();
    await typeAtTheEnd(otherTab.page, 'z');
    await expect.poll(() => reflectionOf(account), SENT).toBe(`${REFLECTION}z`);
    await expect(lab.reflectionBox()).toHaveValue(`${REFLECTION}z`, SENT);
  });

  test('«Salir» in one tab takes the other to the sign-in', async ({
    shell,
    access,
    account,
    otherTab,
  }) => {
    await shell.goto(urls.view('proyecto'));
    await new ShellPage(otherTab.page).goto(urls.view('metodo'));

    await account.open();
    await account.signOut();

    await expect(access.heading('Ingresá al taller')).toBeVisible();
    await expect(new AccessPage(otherTab.page).heading('Ingresá al taller')).toBeVisible();
  });
});

test.describe('two devices of the same account', () => {
  test('a mission approved in one shows its seal, its XP and what it unlocks in the other', async ({
    shell,
    lab,
    compiler,
    api,
    page,
    otherDevice,
  }) => {
    const account = api.progressOf(STUDENT.id);
    const world = curriculumIds.worlds[WORLD]!;
    const required = [...world.trainingIds, ...world.challengeIds].filter(
      (id) => id !== world.bossId,
    );
    const elsewhere = required.filter((id) => id !== RUST_102.id);
    for (const id of elsewhere) account.approve(id, ['t1', 't2', 't3'], AT);
    account.sync(
      {
        epoch: 1,
        sentAt: AT,
        operations: elsewhere.map((exerciseId, index) => ({
          id: `0199f4a2-0000-4000-8000-${String(index).padStart(12, '0')}`,
          at: AT,
          type: 'exercise.prediction',
          exerciseId,
          answer: 0,
          correct: true,
          contentVersion: api.contentVersion,
        })),
      },
      api.contentVersion,
    );

    await shell.goto(urls.exercise(RUST_102.id, 'learn'));
    await lab.predictionOption(RUST_102_ANSWER.option).click();
    await compiler.answer(RUST_102, 'passed');
    await page.goto(urls.exercise(RUST_102.id, 'code'));
    await lab.runCode();
    await expect(lab.review()).toContainText('Revisar es parte de aprender.');
    await expect
      .poll(() => account.row('exercises', RUST_102.id)?.prediction?.answer, SENT)
      .toBe(RUST_102_ANSWER.index);
    account.approve(RUST_102.id, RUST_102.testIds, AT);

    const campaign = new CampaignPage(otherDevice.page);
    await new ShellPage(otherDevice.page).goto(urls.world(WORLD));
    const title = curriculumIds.exercises[RUST_102.id]!.title;
    await expect(campaign.missionCard(title)).toContainText('30/30 XP');
    await expect(
      campaign.world('Estación del robot').getByText('150/ 180 XP', { exact: true }),
    ).toBeVisible();
    await expect(
      campaign.missionLink(curriculumIds.exercises[world.bossId]!.title),
    ).toHaveAccessibleName('Enfrentar el desafío final ↗');
  });
});

async function cutTheApi(context: BrowserContext): Promise<() => Promise<void>> {
  const refuse = (route: Route) => route.abort();
  await context.route('**/api/**', refuse);
  return () => context.unroute('**/api/**', refuse);
}

test('with the session unreachable it shows the progress of the account and sends what is new later', async ({
  shell,
  project,
  api,
  storage,
  context,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the API cannot be reached');
  const account = api.progressOf(STUDENT.id);
  account.take({
    'route.marks': [{ kind: 'milestone', itemKey: routeMilestoneIds[0], marked: true, at: AT }],
  });
  await watchCopySaved(context);
  await shell.goto(urls.view('proyecto'));
  await expect(project.milestone(MILESTONES[0])).toBeChecked();
  expect(await copySaved(page)).toBe(true);

  // The routes of the page come before those of the context: the double steps aside for the cut.
  await page.unroute('**/api/**');
  const restore = await cutTheApi(context);
  await page.reload();
  await expect(project.milestone(MILESTONES[0])).toBeChecked();
  await project.milestone(MILESTONES[1]).click();
  await expect(project.milestone(MILESTONES[1])).toBeChecked();
  const outside = Object.keys(await storage.rawSnapshot()).filter(
    (key) => !key.startsWith(storage.spaceKey('')),
  );
  expect(outside).toEqual([]);

  await restore();
  await api.serve(page);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => markOf(account, routeMilestoneIds[1]!), SENT).toBe(true);
});

test('on a shared computer a note written without the server survives a walk through the menu', async ({
  shell,
  method,
  storage,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 503/, 'the server takes no changes');
  await storage.seedRaw({ [CHOICE]: '1' });
  api.on('POST /api/sync', () => ({ status: 503, json: errorBody('server_error') }));
  page.on('dialog', (dialog) => void dialog.accept());
  await shell.goto(urls.view('metodo'));
  await method.learnedNote.fill(NOTE);
  await expect.poll(() => api.callsTo('POST /api/sync').length, SENT).toBeGreaterThan(0);

  await shell.openFromMenu('laboratorio');
  await expect(shell.heading('laboratorio')).toBeVisible();
  await shell.openFromMenu('metodo');

  await expect(method.learnedNote).toHaveValue(NOTE);
});

test('«Salir» before the content arrives clears the space when nothing was waiting', async ({
  account,
  storage,
  api,
  page,
}) => {
  await storage.seedRaw({
    [`taller-v2:${STUDENT.id}:taller-learning-v1`]: '{"version":1}',
    [`taller-v2:${STUDENT.id}:cola`]: JSON.stringify({
      format: 1,
      touchedAt: new Date().toISOString(),
      operations: [],
    }),
  });
  api.on(`GET ${PORTION_PATHS.guide}`, () => new Promise(() => undefined));
  await page.goto(urls.view('proyecto'));
  await account.open();
  await Promise.all([page.waitForEvent('load'), account.signOut()]);
  expect(api.callsTo('POST /api/auth/logout')).toHaveLength(1);
  expect(await accountKeys(storage)).toEqual([]);
});
