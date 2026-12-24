/* Single evidence rule and what follows a run (ADR 0003, points 7 and 8). */
import assert from 'node:assert/strict';
import { importModule } from './lib/sources.ts';

interface Evidence {
  id: string;
  passed: unknown;
}
interface ExerciseApi {
  testPassed: (result: unknown, testId: string) => boolean;
  hasPassingEvidence: (result: unknown, expectedTests: readonly { id: string }[]) => boolean;
  syncAfterRun: (dependencies: {
    syncSystems: () => void;
    syncCampaign: () => { xpGained?: number } | undefined;
    isCampaignMission: () => boolean;
    notify: (message: string) => void;
    logError: (error: unknown) => void;
    formatXp?: (xp: number) => string;
  }) => void;
}

const { testPassed, hasPassingEvidence, syncAfterRun } = await importModule<ExerciseApi>(
  'frontend/src/entities/exercise/index.ts',
);

const expected = [{ id: 't1' }, { id: 't2' }];
const pass = (id: string): Evidence => ({ id, passed: true });
const fail = (id: string): Evidence => ({ id, passed: false });
const approved = (overrides: Record<string, unknown> = {}) => ({
  success: true,
  code: 'fn main() {}',
  tests: [pass('t1'), pass('t2')],
  ...overrides,
});

let passed = 0;
function scenario(name: string, run: () => void): void {
  run();
  passed++;
  console.log('PASS ' + name);
}

scenario('hasPassingEvidence: edge-case table', () => {
  const cases: [string, unknown, boolean][] = [
    ['fully approved', approved(), true],
    ['no result', undefined, false],
    ['result null', null, false],
    ['result is an array', [pass('t1'), pass('t2')], false],
    ['result is a string', 'success', false],
    ['success as string', approved({ success: 'true' }), false],
    ['success false', approved({ success: false }), false],
    ['transportError true', approved({ transportError: true }), false],
    ['transportError false', approved({ transportError: false }), true],
    ['empty code', approved({ code: '' }), false],
    ['whitespace-only code', approved({ code: ' \n\t ' }), false],
    ['code is not a string', approved({ code: 42 }), false],
    ['tests missing', { success: true, code: 'x' }, false],
    ['tests is not an array', approved({ tests: { t1: true } }), false],
    ['contradictory duplicates', approved({ tests: [pass('t1'), fail('t1'), pass('t2')] }), false],
    ['passing duplicates', approved({ tests: [pass('t1'), pass('t1'), pass('t2')] }), false],
    ['a test is missing', approved({ tests: [pass('t1')] }), false],
    ['extra test', approved({ tests: [pass('t1'), pass('t2'), pass('t3')] }), true],
    ['passed as string', approved({ tests: [pass('t1'), { id: 't2', passed: 'true' }] }), false],
    ['null entry among the tests', approved({ tests: [null, pass('t1'), pass('t2')] }), true],
  ];
  for (const [name, result, outcome] of cases)
    assert.equal(hasPassingEvidence(result, expected), outcome, name);
  assert.equal(hasPassingEvidence(approved(), []), false, 'no expected tests');
  assert.equal(
    hasPassingEvidence(approved({ tests: [] }), []),
    false,
    'empty tests and empty expected',
  );
});

scenario('testPassed: exactly one passing entry with that id', () => {
  const cases: [string, unknown, string, boolean][] = [
    ['passing', { tests: [pass('t1')] }, 't1', true],
    ['failing', { tests: [fail('t1')] }, 't1', false],
    ['absent', { tests: [pass('t2')] }, 't1', false],
    ['passing duplicate', { tests: [pass('t1'), pass('t1')] }, 't1', false],
    ['contradictory duplicate', { tests: [fail('t1'), pass('t1')] }, 't1', false],
    ['passed as string', { tests: [{ id: 't1', passed: 'true' }] }, 't1', false],
    ['tests missing', {}, 't1', false],
    ['tests is not an array', { tests: 'x' }, 't1', false],
    ['result null', null, 't1', false],
    ['null entry', { tests: [null, pass('t1')] }, 't1', true],
  ];
  for (const [name, result, id, outcome] of cases)
    assert.equal(testPassed(result, id), outcome, name);
});

function syncRun(overrides: Partial<Parameters<ExerciseApi['syncAfterRun']>[0]> = {}) {
  const notices: string[] = [],
    errors: unknown[] = [];
  syncAfterRun({
    syncSystems: () => {},
    syncCampaign: () => undefined,
    isCampaignMission: () => true,
    notify: (message) => notices.push(message),
    logError: (error) => errors.push(error),
    ...overrides,
  });
  return { notices, errors };
}

scenario('syncAfterRun: announces the campaign XP earned', () => {
  const { notices, errors } = syncRun({ syncCampaign: () => ({ xpGained: 20 }) });
  assert.deepEqual(notices, ['+20 XP. Tu progreso de campaña está actualizado.']);
  assert.deepEqual(errors, []);
});

scenario('syncAfterRun: does not announce without XP or outside a campaign mission', () => {
  assert.deepEqual(syncRun({ syncCampaign: () => ({ xpGained: 0 }) }).notices, []);
  assert.deepEqual(
    syncRun({ syncCampaign: () => ({ xpGained: 20 }), isCampaignMission: () => false }).notices,
    [],
  );
});

scenario('syncAfterRun: if Systems fails it reports and does not propagate', () => {
  const failure = new Error('Systems broken');
  const { notices, errors } = syncRun({
    syncSystems: () => {
      throw failure;
    },
  });
  assert.deepEqual(notices, [
    'No se pudo actualizar campaña/Sistemas; tu resultado quedó guardado.',
  ]);
  assert.deepEqual(errors, [failure]);
});

scenario('syncAfterRun: if Systems throws, campaign is still called and its XP announced', () => {
  const calls: string[] = [];
  const { notices, errors } = syncRun({
    syncSystems: () => {
      throw new Error('Systems broken');
    },
    syncCampaign: () => (calls.push('campaign'), { xpGained: 20 }),
  });
  assert.deepEqual(calls, ['campaign']);
  assert.equal(errors.length, 1);
  assert.deepEqual(notices, [
    '+20 XP. Tu progreso de campaña está actualizado.',
    'No se pudo actualizar campaña/Sistemas; tu resultado quedó guardado.',
  ]);
});

scenario('syncAfterRun: with both failing it records both errors and announces once', () => {
  const systemsFailure = new Error('Systems broken');
  const campaignFailure = new Error('Campaign broken');
  const { notices, errors } = syncRun({
    syncSystems: () => {
      throw systemsFailure;
    },
    syncCampaign: () => {
      throw campaignFailure;
    },
  });
  assert.deepEqual(errors, [systemsFailure, campaignFailure]);
  assert.deepEqual(notices, [
    'No se pudo actualizar campaña/Sistemas; tu resultado quedó guardado.',
  ]);
});

scenario('syncAfterRun: a custom formatXp gives the notice text', () => {
  const { notices } = syncRun({
    syncCampaign: () => ({ xpGained: 7 }),
    formatXp: (xp) => `You earned ${xp} points`,
  });
  assert.deepEqual(notices, ['You earned 7 points']);
});

scenario('syncAfterRun: if campaign or its query fails it reports and does not propagate', () => {
  const failure = new Error('Campaign broken');
  const throwing = () => {
    throw failure;
  };
  const expectedNotice = ['No se pudo actualizar campaña/Sistemas; tu resultado quedó guardado.'];
  for (const overrides of [
    { syncCampaign: throwing },
    { syncCampaign: () => ({ xpGained: 5 }), isCampaignMission: throwing },
  ]) {
    const { notices, errors } = syncRun(overrides);
    assert.deepEqual(notices, expectedNotice);
    assert.deepEqual(errors, [failure]);
  }
});

console.log(passed + ' exercise evidence scenarios passed.');
