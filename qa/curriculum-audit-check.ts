import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('curriculum-audit entry');

const ENTRY_SOURCES = [
  'qa/curriculum-audit.ts',
  'qa/lib/audit-summary.ts',
  'qa/lib/audit-surface.ts',
  'qa/lib/sources.ts',
  'qa/lib/content-document.ts',
];
const OUTPUTS = ['report.json', 'report.txt', 'summary.md'];
const STALE = 'verdict: green, from an earlier run';
const REPORT_EXAMPLE = path.join(repoRoot, 'qa/fixtures/shared/audit-report-example.json');
const STOP_INSTANCE = 'compose --profile audit rm --stop --force executor-audit';

const FAKE_DOCKER = `#!/bin/sh
echo "$*" >> "$FAKE_LOG"
case "$*" in
  'image inspect '*) echo "sha256:${'1'.repeat(64)}" ;;
  'ps --quiet '*'service=audit') printf '%s' "$FAKE_OTHER_AUDIT" ;;
  'ps '*'service=executor-audit '*) printf '%s' "$FAKE_RUNNING_PROJECT" ;;
  'compose '*' up '*) exit "\${FAKE_UP_EXIT:-0}" ;;
  'compose '*' run '*)
    if [ -n "$FAKE_REPORT" ]; then cp "$FAKE_REPORT" qa/curriculum-audit/report.json; fi
    if [ -n "$FAKE_SIGNAL" ]; then kill -s "$FAKE_SIGNAL" "$PPID"; kill -s "$FAKE_SIGNAL" $$; fi
    exit "\${FAKE_RUN_EXIT:-0}" ;;
esac
`;
const FAKE_GIT = `#!/bin/sh
if [ "$1" = rev-parse ]; then echo "${'a'.repeat(40)}"; fi
`;

const workspaces: string[] = [];
process.on('exit', () => {
  for (const workspace of workspaces) rmSync(workspace, { recursive: true, force: true });
});

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
  dockerCalls: string[];
  outputs: Record<string, string | null>;
}

function runEntry(fake: Record<string, string> = {}): Run {
  const root = mkdtempSync(path.join(tmpdir(), 'taller-audit-entry-'));
  workspaces.push(root);
  for (const source of ENTRY_SOURCES) {
    mkdirSync(path.dirname(path.join(root, source)), { recursive: true });
    copyFileSync(path.join(repoRoot, source), path.join(root, source));
  }
  writeFileSync(path.join(root, 'package.json'), '{"type": "module"}');
  symlinkSync(path.join(repoRoot, 'node_modules'), path.join(root, 'node_modules'));
  const bin = path.join(root, 'bin');
  mkdirSync(bin);
  for (const [name, script] of Object.entries({ docker: FAKE_DOCKER, git: FAKE_GIT })) {
    writeFileSync(path.join(bin, name), script);
    chmodSync(path.join(bin, name), 0o755);
  }
  const reports = path.join(root, 'qa/curriculum-audit');
  mkdirSync(reports);
  for (const output of OUTPUTS) writeFileSync(path.join(reports, output), STALE);
  const log = path.join(root, 'docker.log');
  writeFileSync(log, '');

  const result = spawnSync(process.execPath, [path.join(root, 'qa/curriculum-audit.ts')], {
    encoding: 'utf8',
    timeout: 30_000,
    env: { PATH: `${bin}:${process.env.PATH}`, FAKE_LOG: log, ...fake },
  });

  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    dockerCalls: readFileSync(log, 'utf8').split('\n').filter(Boolean),
    outputs: Object.fromEntries(
      OUTPUTS.map((output) => {
        const file = path.join(reports, output);
        return [output, existsSync(file) ? readFileSync(file, 'utf8') : null];
      }),
    ),
  };
}

const NO_OUTPUTS = { 'report.json': null, 'report.txt': null, 'summary.md': null };

test('a finished run writes its own summary, keeps no old output and stops the instance', () => {
  const run = runEntry({ FAKE_REPORT: REPORT_EXAMPLE });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.outputs['summary.md'] ?? '', /^```taller-audit-summary$/m);
  assert.equal(run.outputs['report.txt'], null);
  assert.equal(run.dockerCalls.at(-1), STOP_INSTANCE);
});

test('a run with findings exits 1, writes the summary and stops the instance', () => {
  const run = runEntry({ FAKE_REPORT: REPORT_EXAMPLE, FAKE_RUN_EXIT: '1' });
  assert.equal(run.status, 1, run.stderr);
  assert.match(run.stdout, /Resumen para la descripción del PR/);
  assert.equal(run.dockerCalls.at(-1), STOP_INSTANCE);
});

test('a run that the command rejects leaves no old green summary behind', () => {
  const run = runEntry({ FAKE_RUN_EXIT: '2' });
  assert.equal(run.status, 2, run.stderr);
  assert.deepEqual(run.outputs, NO_OUTPUTS);
  assert.equal(run.dockerCalls.at(-1), STOP_INSTANCE);
});

test('without a report it warns and does not pass as findings', () => {
  const run = runEntry({ FAKE_RUN_EXIT: '1' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /la auditoría no dejó informe \(código 1\): no vale como corrida/);
  assert.doesNotMatch(run.stdout, /Resumen para la descripción del PR/);
});

for (const signal of ['INT', 'TERM', 'HUP']) {
  test(`cut by SIG${signal} it stops the instance and leaves no old output`, () => {
    const run = runEntry({ FAKE_SIGNAL: signal });
    assert.equal(run.status, 2, run.stderr);
    assert.deepEqual(run.outputs, NO_OUTPUTS);
    assert.equal(run.dockerCalls.at(-1), STOP_INSTANCE);
  });
}

test('it refuses while an executor-audit is up in any project, touching nothing', () => {
  const run = runEntry({ FAKE_RUNNING_PROJECT: 'another-worktree' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /executor-audit está arriba en el proyecto another-worktree/);
  assert.deepEqual(
    run.dockerCalls.filter((call) => call.startsWith('compose ')),
    [],
  );
  assert.equal(run.outputs['summary.md'], STALE);
});

test('it leaves the instance up while another audit container still uses it', () => {
  const run = runEntry({ FAKE_REPORT: REPORT_EXAMPLE, FAKE_OTHER_AUDIT: 'f00d' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.dockerCalls.includes(STOP_INSTANCE), false);
});

test('when Compose cannot start the instance it says so, exits 2 and runs no audit', () => {
  const run = runEntry({ FAKE_UP_EXIT: '1' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /Compose no levantó la instancia de auditoría \(executor-audit\)/);
  assert.equal(
    run.dockerCalls.some((call) => / run /.test(call)),
    false,
  );
  assert.deepEqual(run.outputs, NO_OUTPUTS);
  assert.equal(run.dockerCalls.at(-1), STOP_INSTANCE);
});

done();
