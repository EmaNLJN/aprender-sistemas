import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('deploy-script');

// FAIL_ON is the text of the step that fails; LEGACY, how many accounts are called `taller`.
const FAKE_DOCKER = `#!/bin/sh
printf '%s\\n' "$*" >> "$CALLS"
case "$*" in *"$FAIL_ON"*) [ -z "$FAIL_ON" ] || exit 7 ;; esac
case "$*" in 'compose exec -T mysql '*) echo "$LEGACY" ;; esac
`;

const directory = mkdtempSync(path.join(tmpdir(), 'taller-deploy-'));
process.on('exit', () => rmSync(directory, { recursive: true, force: true }));
writeFileSync(path.join(directory, 'docker'), FAKE_DOCKER);
chmodSync(path.join(directory, 'docker'), 0o755);

function deploy(failOn = '', legacy = '0'): { status: number | null; calls: string[] } {
  const file = path.join(directory, 'calls');
  rmSync(file, { force: true });
  const result = spawnSync('sh', [path.join(repoRoot, 'backend/api/scripts/deploy.sh')], {
    env: {
      PATH: `${directory}${path.delimiter}${process.env.PATH ?? ''}`,
      CALLS: file,
      FAIL_ON: failOn,
      LEGACY: legacy,
    },
    encoding: 'utf8',
  });
  const calls = existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : [];
  return { status: result.status, calls };
}

const GRANTS = 'compose --profile ops run --rm --no-deps db-grants';
const REPLACE =
  'compose up -d --wait --no-deps mysql grants php taller scheduler executor worker-runs worker-mail';
const STEPS = [
  'compose build',
  'compose up -d --wait mysql',
  'compose run --rm --no-deps grants-users',
  'compose run --rm --no-deps migrate',
  GRANTS,
  REPLACE,
];

test('it replaces the services only after the accounts, the migration and the grants', () => {
  const { status, calls } = deploy();
  assert.equal(status, 0);
  assert.deepEqual(calls.slice(0, -1), STEPS);
  assert.match(calls.at(-1) ?? '', /^compose exec -T mysql /);
});

test('a step that fails stops the deploy there', () => {
  for (const [index, step] of STEPS.entries()) {
    const { status, calls } = deploy(step);
    assert.equal(status, 7, step);
    assert.deepEqual(calls, STEPS.slice(0, index + 1), step);
  }
});

test('the account of older volumes is asked to go once the services use their own', () => {
  const { status, calls } = deploy('', '1');
  assert.equal(status, 0);
  assert.equal(calls.at(-1), GRANTS);
  assert.equal(calls.length, STEPS.length + 2);
});

done();
