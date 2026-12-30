import { describe, expect, it } from 'vitest';
import { parseServerRun } from './server-run';
import { RUN_ID, RUN_NONCE, runBodyFactory, waitingRunBody, withData } from './server-run.factory';

describe('parseServerRun (contract of B2 with attemptId)', () => {
  it('reads the fields the lab uses from the example of the contract', () => {
    expect(parseServerRun(withData(runBodyFactory.build()))).toEqual({
      id: RUN_ID,
      status: 'passed',
      reason: null,
      queuePosition: null,
      stdout: `__TALLER_TEST__${RUN_NONCE}:t1:PASS\n__TALLER_TEST__${RUN_NONCE}:t2:PASS\n__TALLER_TEST__${RUN_NONCE}:t3:PASS\n__TALLER_END__${RUN_NONCE}:3\n`,
      stderr: '',
      truncated: false,
      tests: [
        { key: 't1', outcome: 'pass' },
        { key: 't2', outcome: 'pass' },
        { key: 't3', outcome: 'pass' },
      ],
      customTest: null,
      attemptId: 1873,
    });
  });

  it('reads a run that waits in the queue', () => {
    expect(parseServerRun(withData(waitingRunBody('queued', 3)))).toMatchObject({
      status: 'queued',
      queuePosition: 3,
      stdout: null,
      tests: [],
      attemptId: null,
    });
  });

  it('keeps a reason that the lab does not know yet', () => {
    expect(
      parseServerRun(withData(runBodyFactory.build({ status: 'infra_error', reason: 'brand_new' })))
        ?.reason,
    ).toBe('brand_new');
  });

  it.for([
    ['the run without its envelope', runBodyFactory.build()],
    ['an unknown status', withData(runBodyFactory.build({ status: 'finished' }))],
    ['a test that is not a list', { data: { ...runBodyFactory.build(), tests: 'pass' } }],
    [
      'an unknown outcome',
      withData(runBodyFactory.build({ tests: [{ key: 't1', outcome: 'ok' }] })),
    ],
    ['an id that is not text', { data: { ...runBodyFactory.build(), id: 7 } }],
    ['a reason that is not text', { data: { ...runBodyFactory.build(), reason: 5 } }],
    ['an output that is not text', { data: { ...runBodyFactory.build(), stdout: ['hola'] } }],
    ['an error output that is not text', { data: { ...runBodyFactory.build(), stderr: 1 } }],
    ['an attempt of zero', withData(runBodyFactory.build({ attemptId: 0 }))],
    ['an attempt as text', { data: { ...runBodyFactory.build(), attemptId: '1873' } }],
    ['a queue place as text', { data: { ...waitingRunBody('queued'), queuePosition: '3' } }],
    ['an unknown custom outcome', withData(runBodyFactory.build({ customTest: 'ok' }))],
  ] as const)('reads %s as unreadable', ([, body]) => {
    expect(parseServerRun(body)).toBeNull();
  });
});
