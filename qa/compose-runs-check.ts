import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('compose-runs');

interface Service {
  networks?: string[];
  ports?: unknown[];
  volumes?: string[];
  group_add?: string[];
  read_only?: boolean;
  cap_drop?: string[];
  dns?: string[];
  stop_grace_period?: string;
  pids_limit?: number;
  environment?: Record<string, string>;
  command?: string[];
  deploy?: { replicas?: string };
  profiles?: string[];
  build?: unknown;
  image?: string;
}

interface Compose {
  services: Record<string, Service>;
  networks: Record<string, { internal?: boolean }>;
}

function read(file: string): string {
  return readFileSync(path.join(repoRoot, file), 'utf8');
}

function secondsOf(duration: string | undefined): number {
  const match = /^(\d+)s$/.exec(duration ?? '');
  assert.ok(match, `a duration in seconds was expected, got ${String(duration)}`);
  return Number(match[1]);
}

function numberAfter(source: string, pattern: RegExp): number {
  const match = pattern.exec(source);
  assert.ok(match, `${String(pattern)} did not match`);
  return Number(match[1]);
}

// Runs a script with a stand-in for docker and returns the docker commands it sent.
function dockerCallsOf(script: string): string[] {
  const bin = mkdtempSync(path.join(tmpdir(), 'taller-fake-docker-'));
  try {
    writeFileSync(
      path.join(bin, 'docker'),
      `#!/bin/sh
echo "$*" >> "${bin}/calls"
case "$*" in
  'compose config') echo 'name: demo' ;;
  'volume ls'*) echo 'demo_mysql-bench-data' ;;
  'network ls'*) echo 'demo_bench' ;;
esac
`,
    );
    chmodSync(path.join(bin, 'docker'), 0o755);
    execFileSync('sh', [path.join(repoRoot, script)], {
      env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}` },
    });
    return readFileSync(path.join(bin, 'calls'), 'utf8').trim().split('\n');
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
}

const compose = parse(read('docker/compose.yaml'), { merge: true }) as Compose;
const { executor, 'worker-runs': worker } = compose.services;
const executorJobTimeout = numberAfter(
  read('backend/api/app/Jobs/ExecuteRun.php'),
  /const TIMEOUT = (\d+);/,
);

test('the executor sits only in the sandbox network, publishes nothing and is locked down', () => {
  assert.deepEqual(executor.networks, ['sandbox']);
  assert.equal(executor.ports, undefined);
  assert.ok(executor.volumes?.includes('/var/run/docker.sock:/var/run/docker.sock'));
  assert.equal(executor.group_add?.length, 1);
  assert.equal(executor.read_only, true);
  assert.deepEqual(executor.cap_drop, ['ALL']);
  assert.deepEqual(executor.dns, ['127.0.0.1']);
  assert.equal(executor.stop_grace_period, '45s');
});

test('the executor bounds the Go threads of the docker CLI it spawns, so its pids limit holds on any host', () => {
  assert.equal(executor.environment?.GOMAXPROCS, '2');
  assert.ok((executor.pids_limit ?? 0) >= 128, `pids_limit is ${String(executor.pids_limit)}`);
});

test('the worker joins app and sandbox, scales with the executor slots and matches the job timeout', () => {
  assert.deepEqual(worker.networks, ['app', 'sandbox']);
  assert.match(worker.deploy?.replicas ?? '', /EXECUTOR_MAX_CONCURRENT/);
  assert.equal(worker.stop_grace_period, '150s');
  const command = worker.command ?? [];
  assert.ok(command.includes('--tries=1'));
  assert.ok(command.includes(`--timeout=${executorJobTimeout}`));
});

test('the sandbox network is internal and only the executor and the worker use it', () => {
  assert.equal(compose.networks.sandbox.internal, true);
  const members = Object.entries(compose.services)
    .filter(([, service]) => service.networks?.includes('sandbox'))
    .map(([name]) => name)
    .sort();
  assert.deepEqual(members, ['executor', 'worker-runs']);
});

test('EXECUTOR_TOKEN reaches only the executor and the worker', () => {
  const holders = Object.entries(compose.services)
    .filter(([, service]) => service.environment?.EXECUTOR_TOKEN !== undefined)
    .map(([name]) => name)
    .sort();
  assert.deepEqual(holders, ['executor', 'worker-runs']);
  const anchors = read('docker/compose.yaml').split(/^services:/m)[0];
  const tokenLines = anchors.split('\n').filter((line) => line.includes('EXECUTOR_TOKEN'));
  assert.equal(tokenLines.length, 1);
  assert.match(tokenLines[0], /^x-executor-token:/);
});

test('the sandbox images build under their own profile with the names the executor expects', () => {
  for (const [name, image] of [
    ['sandbox-rust', 'taller-sandbox-rust:local'],
    ['sandbox-go', 'taller-sandbox-go:local'],
  ]) {
    const service = compose.services[name];
    assert.deepEqual(service.profiles, ['sandbox-images']);
    assert.equal(service.image, image);
    assert.ok(service.build);
  }
  assert.equal(executor.environment?.EXECUTOR_RUST_IMAGE, 'taller-sandbox-rust:local');
  assert.equal(executor.environment?.EXECUTOR_GO_IMAGE, 'taller-sandbox-go:local');
});

test('the deadline chain closes: executor write timeout < PHP request timeout, job timeout < worker grace', () => {
  const writeTimeout = numberAfter(
    read('backend/executor/cmd/executor/main.go'),
    /writeTimeout\s*=\s*(\d+) \* time\.Second/,
  );
  const requestTimeout = numberAfter(
    read('backend/api/config/runs.php'),
    /'request_timeout' => (\d+)/,
  );
  assert.ok(writeTimeout < requestTimeout);
  assert.ok(executorJobTimeout < secondsOf(worker.stop_grace_period));
});

test('the STATS_* settings that the API documents reach php, with the defaults of its config', () => {
  const config = read('backend/api/config/stats.php');
  const documented = read('backend/api/.env.example').split('\n');
  const settings = [...config.matchAll(/env\('(STATS_\w+)', '?([^')]+)'?\)/g)];
  assert.deepEqual(
    settings.map(([, name]) => name),
    [
      'STATS_TIMEZONE',
      'STATS_CACHE_SECONDS',
      'STATS_MAX_EXECUTION_MS',
      'STATS_RETRY_AFTER_SECONDS',
    ],
  );
  for (const [, name, fallback] of settings) {
    assert.equal(compose.services.php.environment?.[name], `\${${name}:-${fallback}}`, name);
    assert.ok(documented.includes(`${name}=${fallback}`), `${name} is missing in .env.example`);
  }
});

test('taking the stats bench down removes its services, volume and network, and nothing else', () => {
  assert.deepEqual(dockerCallsOf('backend/api/scripts/stats-bench-down.sh'), [
    'compose config',
    'compose --profile stats-bench rm --stop --force bench mysql-bench',
    'volume ls --quiet --filter label=com.docker.compose.project=demo --filter label=com.docker.compose.volume=mysql-bench-data',
    'volume rm demo_mysql-bench-data',
    'network ls --format {{.Name}} --filter label=com.docker.compose.project=demo --filter label=com.docker.compose.network=bench',
    'network rm demo_bench',
  ]);
  const scripts = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.equal(
    scripts.scripts['api:stats:bench:down'],
    'sh backend/api/scripts/stats-bench-down.sh',
  );
});

// `down -v` removes every volume of the project, the one of the real database included.
test('nothing suggests removing volumes with down to clean up the stats bench', () => {
  for (const file of [
    'specs/025-c5-estadisticas/quickstart.md',
    'specs/025-c5-estadisticas/plan.md',
    'backend/api/AGENTS.md',
    'backend/api/scripts/stats-bench.sh',
  ]) {
    assert.doesNotMatch(read(file), /down -v|down --volumes/, file);
  }
});

done();
