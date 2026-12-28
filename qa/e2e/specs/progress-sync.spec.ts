import { expect, test } from '../fixtures';
import { EMPTY_AREAS, STUDENT, errorBody } from '../lib/api-contract';
import { RUST_01 } from '../lib/compiler-results';
import { frozenProgress } from '../lib/curriculum';
import { urls } from '../lib/urls';

const MILESTONE = 'Un lugar para guardar cosas';
const SPACE = `taller-v2:${STUDENT.id}:`;
const SHARED_MODE = `taller-v2-compartida:${STUDENT.id}`;
const START = new Date('2026-10-28T12:00:00.000Z');
const SYNC = 'POST /api/sync';
const PHOTO = 'GET /api/progress';

const MARKED = {
  marks: [
    {
      kind: 'milestone',
      itemKey: 'rust-memory',
      marked: true,
      at: START.toISOString(),
      revision: 1,
    },
  ],
  quiz: [],
  notes: [],
};

function exerciseRow(exerciseId: string, attemptCount: number, attemptId: number) {
  return {
    exerciseId,
    revision: 1,
    prediction: null,
    predictionCorrect: { value: false, at: null },
    assisted: false,
    solutionSeen: false,
    hintsRevealed: null,
    reflection: null,
    customTest: null,
    review: null,
    solvedAt: null,
    serverSolvedAt: null,
    proof: null,
    lastAttempt: {
      attemptId,
      at: START.toISOString(),
      outcome: 'passed',
      legacy: false,
      tests: [],
    },
    attemptCount,
    legacyAttempts: 0,
  };
}

function photo(overrides: Record<string, unknown> = {}) {
  return {
    status: 200,
    json: {
      userId: STUDENT.id,
      epoch: 1,
      revision: 0,
      resetAt: null,
      contentVersion: 'x',
      serverTime: START.toISOString(),
      full: true,
      ...EMPTY_AREAS,
      ...overrides,
    },
  };
}

function progressKeys(snapshot: Record<string, string>): string[] {
  return Object.keys(snapshot).filter((key) => key.startsWith('taller-'));
}

test('a boot with the frozen v1 keys writes nothing to them nor to the space (FR-072)', async ({
  shell,
  storage,
}) => {
  await storage.seedRaw(frozenProgress);
  await storage.watchWrites();
  await shell.goto(urls.view('proyecto'));
  await expect(shell.heading('proyecto')).toBeVisible();
  expect(await storage.rawWrites()).toEqual([]);
  expect(await storage.rawSnapshot()).toEqual(frozenProgress);
});

test('a change goes to the server two seconds later, for the account of the session', async ({
  shell,
  project,
  api,
  page,
}) => {
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
  const call = api.callsTo(SYNC)[0];
  expect(call?.user).toBe(String(STUDENT.id));
  expect(call?.body).toMatchObject({
    epoch: 1,
    format: 2,
    operations: [{ type: 'route.mark', kind: 'milestone', itemKey: 'rust-memory', marked: true }],
  });
});

test('what another device did is there from the first view', async ({ shell, project, api }) => {
  api.on(PHOTO, () => photo({ revision: 1, route: MARKED }));
  await shell.goto(urls.view('proyecto'));
  await expect(project.milestone(MILESTONE)).toBeChecked();
});

test('a change made without connection is sent when the page opens again', async ({
  shell,
  project,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/net::ERR_FAILED/, 'the connection is down for the first send');
  api.reply(SYNC, { status: 0, abort: true });
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
  await page.reload();
  await expect(project.milestone(MILESTONE)).toBeChecked();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(2);
  expect(api.callsTo(SYNC)[1]?.body).toMatchObject({
    operations: [{ kind: 'milestone', itemKey: 'rust-memory', marked: true }],
  });
});

test('the space of another account goes when it was synced and stays with something unsent (FR-069)', async ({
  shell,
  storage,
}) => {
  const touchedAt = new Date().toISOString();
  await storage.seedRaw({
    'taller-v2:7:taller-learning-v1': '{"version":1}',
    'taller-v2:7:cola': JSON.stringify({ format: 1, touchedAt, operations: [] }),
    'taller-v2:8:cola': JSON.stringify({ format: 1, touchedAt, operations: [{ id: 'a' }] }),
  });
  await shell.goto(urls.view('proyecto'));
  await expect(shell.heading('proyecto')).toBeVisible();
  expect(progressKeys(await storage.rawSnapshot())).toEqual(['taller-v2:8:cola']);
});

test('a tab left with another account stops sending (FR-065)', async ({
  shell,
  project,
  api,
  page,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'the session belongs to another account now');
  api.reply(SYNC, { status: 409, json: errorBody('account_mismatch') });
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
  await expect(shell.mismatchDialog).toBeVisible();
  // The change is still queued, and coming back online would send it.
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.clock.runFor(120_000);
  expect(api.callsTo(SYNC)).toHaveLength(1);
});

test('the shared computer leaves no progress in the browser (SC-004)', async ({
  shell,
  project,
  storage,
  api,
  page,
}) => {
  await storage.seedRaw({ [SHARED_MODE]: '1' });
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await expect(project.milestone(MILESTONE)).toBeChecked();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
  expect(progressKeys(await storage.rawSnapshot())).toEqual([SHARED_MODE]);
});

test('with the storage blocked it shows the progress of the account and still sends', async ({
  shell,
  project,
  storage,
  api,
  page,
}) => {
  await storage.block();
  api.on(PHOTO, () => photo({ revision: 1, route: MARKED }));
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await expect(project.milestone(MILESTONE)).toBeChecked();
  await project.milestone(MILESTONE).click();
  await page.clock.runFor(2_500);
  await expect.poll(() => api.callsTo(SYNC).length).toBe(1);
  expect(api.callsTo(SYNC)[0]?.body).toMatchObject({
    operations: [{ itemKey: 'rust-memory', marked: false }],
  });
});

test('when another device erased the progress, it keeps a copy of the unsent and loads the new one (FR-075)', async ({
  shell,
  project,
  api,
  page,
  storage,
  pageIssues,
}) => {
  pageIssues.expectIssue(/status of 409/, 'another device erased the progress');
  api.reply(SYNC, { status: 409, json: { ...errorBody('epoch_mismatch'), epoch: 2, revision: 1 } });
  api.reply(PHOTO, photo(), photo({ epoch: 2, revision: 1, resetAt: START.toISOString() }));
  await page.clock.install({ time: START });
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await page.clock.runFor(2_500);
  await expect(project.milestone(MILESTONE)).not.toBeChecked();
  const kept = JSON.parse((await storage.rawSnapshot())[`${SPACE}copia-epoca`] ?? 'null') as {
    operations: unknown[];
  };
  expect(kept.operations).toHaveLength(1);
});

test('«Salir» sends what was pending before it signs out, and leaves nothing of the account', async ({
  shell,
  project,
  account,
  api,
  storage,
}) => {
  await shell.goto(urls.view('proyecto'));
  await project.milestone(MILESTONE).click();
  await account.open();
  await account.signOut();
  await expect.poll(() => api.callsTo('POST /api/auth/logout').length).toBe(1);
  const order = api.calls.filter((call) => call.method === 'POST').map((call) => call.path);
  expect(order.slice(0, 2)).toEqual(['/api/sync', '/api/auth/logout']);
  // «Salir» loads the page again: a read that the load cuts short is tried again.
  await expect(async () => {
    expect(progressKeys(await storage.rawSnapshot())).toEqual([]);
  }).toPass({ timeout: 5_000 });
});

test('«Borrar todo» clears the account space and leaves the v1 keys of the browser (FR-074)', async ({
  shell,
  method,
  progressQuestion,
  storage,
}) => {
  await storage.seed(frozenProgress);
  await storage.seedRaw(frozenProgress);
  await shell.goto(urls.view('metodo'));
  await progressQuestion.button('No es mío').click();
  await method.resetEverything();
  await expect(shell.toast).toHaveText('Progreso reiniciado. Un nuevo comienzo.');
  const stored = await storage.rawSnapshot();
  for (const [key, text] of Object.entries(frozenProgress)) expect(stored[key]).toBe(text);
  // The shell saves again which language it shows; nothing of the progress stays with it.
  const left = Object.entries(stored).filter(([key]) => key.startsWith(`${SPACE}taller-`));
  expect(left.map(([key]) => key)).toEqual([`${SPACE}taller-learning-v1`]);
  expect(JSON.parse(left[0]?.[1] ?? 'null')).toEqual({
    version: 1,
    language: 'rust',
    completed: [],
    milestones: [],
    favorites: [],
    quizAnswers: {},
    notes: { rust: { learned: '', next: '' }, go: { learned: '', next: '' } },
    minutes: 25,
  });
});

test('after a run, the review shows the attempts that the server counted (D1c-6)', async ({
  shell,
  lab,
  compiler,
  api,
}) => {
  api.on(PHOTO, () => photo({ revision: 1, exercises: [exerciseRow(RUST_01.id, 2, 100)] }));
  api.on(SYNC, (call) => {
    const { epoch, sentAt, operations } = call.body as {
      epoch: number;
      sentAt: string;
      operations: { id: string }[];
    };
    return {
      status: 200,
      json: {
        epoch,
        revision: 2,
        serverTime: sentAt,
        contentVersion: api.contentVersion,
        results: operations.map(({ id }) => ({ id, status: 'applied' })),
        changes: { full: false, ...EMPTY_AREAS, exercises: [exerciseRow(RUST_01.id, 3, 101)] },
      },
    };
  });
  await compiler.answer(RUST_01, 'passed');
  await shell.goto(urls.exercise(RUST_01.id, 'code'));
  await lab.runCode();
  await expect(lab.review()).toContainText('3 intentos. Revisar es parte de aprender.');
});
