import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { PRIVACY_NOTICE } from '../frontend/src/entities/privacy-notice/config/privacy-notice.ts';
import { AUDITED_SURFACE } from './lib/audit-surface.ts';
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
  user?: string;
  healthcheck?: unknown;
  security_opt?: string[];
  privileged?: boolean;
  init?: boolean;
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

test('EXECUTOR_TOKEN reaches only the two executors, the worker and the audit command', () => {
  const holders = Object.entries(compose.services)
    .filter(([, service]) => service.environment?.EXECUTOR_TOKEN !== undefined)
    .map(([name]) => name)
    .sort();
  assert.deepEqual(holders, ['audit', 'executor', 'executor-audit', 'worker-runs']);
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

test('the preview joins the web network of the stack, so its Nginx reaches php for /api/', () => {
  const preview = parse(read('docker/compose.preview.yaml')) as {
    services: { preview: { networks?: string[]; network_mode?: string } };
    networks: Record<string, { external?: boolean; name?: string }>;
  };
  assert.equal(preview.services.preview.network_mode, undefined);
  assert.ok(preview.services.preview.networks?.includes('stack-web'));
  assert.deepEqual(preview.networks['stack-web'], { external: true, name: 'taller-rust-go_web' });
});

test('the Laravel services read PRIVACY_VERSION, by default the version of the front notice', () => {
  for (const name of ['php', 'migrate', 'scheduler', 'worker-runs']) {
    assert.equal(
      compose.services[name]?.environment?.PRIVACY_VERSION,
      `\${PRIVACY_VERSION:-${PRIVACY_NOTICE.version}}`,
      `${name} does not receive PRIVACY_VERSION`,
    );
  }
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

const { 'executor-audit': auditExecutor, audit } = compose.services;

test('the audit instance is the same executor under its own label, in its own network (FR-010)', () => {
  assert.deepEqual(auditExecutor.profiles, ['audit']);
  assert.deepEqual(auditExecutor.networks, ['audit']);
  assert.equal(auditExecutor.environment?.EXECUTOR_INSTANCE, 'auditoria');
  assert.equal(executor.environment?.EXECUTOR_INSTANCE, undefined);
  for (const key of [
    'build',
    'volumes',
    'group_add',
    'read_only',
    'cap_drop',
    'dns',
    'pids_limit',
    'stop_grace_period',
    'healthcheck',
  ] as const) {
    assert.deepEqual(auditExecutor[key], executor[key], key);
  }
  for (const key of ['EXECUTOR_RUST_IMAGE', 'EXECUTOR_GO_IMAGE', 'GOMAXPROCS'] as const) {
    assert.equal(auditExecutor.environment?.[key], executor.environment?.[key], key);
  }
  assert.equal(auditExecutor.environment?.EXECUTOR_RUNTIME, '${AUDIT_RUNTIME:-runsc}');
  assert.equal(auditExecutor.environment?.EXECUTOR_MAX_CONCURRENT, '${AUDIT_CONCURRENCY:-4}');
});

test('the audit command reaches its instance and MySQL only, without the Docker socket (FR-010, FR-020)', () => {
  assert.deepEqual(audit.profiles, ['audit']);
  assert.deepEqual(audit.networks, ['app', 'audit']);
  assert.deepEqual(audit.volumes, ['./qa/curriculum-audit:/audit']);
  assert.equal(audit.environment?.EXECUTOR_URL, 'http://executor-audit:8080');
  assert.equal(audit.environment?.EXECUTOR_RUNTIME, auditExecutor.environment?.EXECUTOR_RUNTIME);
  assert.equal(
    audit.environment?.AUDIT_CONCURRENCY,
    auditExecutor.environment?.EXECUTOR_MAX_CONCURRENT,
  );
  assert.equal(audit.environment?.AUDIT_INSTANCE, auditExecutor.environment?.EXECUTOR_INSTANCE);
  assert.equal(audit.environment?.AUDIT_REPORT_DIRECTORY, '/audit');
  assert.equal(audit.user, '${AUDIT_UID:-82}:${AUDIT_GID:-82}');
});

test('both executors differ only in their profile, network, environment and restart policy (R6)', () => {
  const own = new Set(['profiles', 'networks', 'environment', 'restart']);
  const shared = (service: Service) =>
    Object.fromEntries(Object.entries(service).filter(([key]) => !own.has(key)));
  assert.deepEqual(shared(auditExecutor), shared(executor));
  assert.deepEqual(executor.security_opt, ['no-new-privileges:true']);
});

test('the audit command keeps the hardening of the API image (FR-020)', () => {
  assert.equal(audit.read_only, true);
  assert.deepEqual(audit.cap_drop, ['ALL']);
  assert.deepEqual(audit.security_opt, ['no-new-privileges:true']);
  assert.equal(audit.privileged, undefined);
  assert.equal(audit.group_add, undefined);
  assert.equal(audit.init, true);
  assert.equal(audit.ports, undefined);
});

test('every entry of the audited surface exists: a moved file would blind the gate (FR-032)', () => {
  const missing = AUDITED_SURFACE.filter((entry) => !existsSync(path.join(repoRoot, entry)));
  assert.deepEqual(missing, []);
});

test('the audit network is internal and only the audit command and its instance use it', () => {
  assert.equal(compose.networks.audit.internal, true);
  const members = Object.entries(compose.services)
    .filter(([, service]) => service.networks?.includes('audit'))
    .map(([name]) => name)
    .sort();
  assert.deepEqual(members, ['audit', 'executor-audit']);
});

test('the limits of the audit are those of the executor profiles (R14)', () => {
  const profile = read('backend/executor/internal/sandbox/profile.go');
  const audit = read('backend/api/config/audit.php');
  const phase = (block: RegExp) => {
    const match = block.exec(profile);
    assert.ok(match, String(block));
    return { ms: Number(match[1]) * 1000, mib: Number(match[2]) };
  };
  const run = phase(/run := Phase\{\s*Timeout: (\d+) \* time\.Second, MemoryMiB: (\d+)/);
  const rust = phase(
    /"rust": \{[\s\S]*?Compile: Phase\{\s*Timeout: (\d+) \* time\.Second, MemoryMiB: (\d+)/,
  );
  const go = phase(
    /"go": \{[\s\S]*?Compile: Phase\{\s*Timeout: (\d+) \* time\.Second, MemoryMiB: (\d+)/,
  );
  assert.equal(numberAfter(audit, /'compile_ms' => \['rust' => (\d+)/), rust.ms);
  assert.equal(numberAfter(audit, /'compile_ms' => \[[^\]]*'go' => (\d+)/), go.ms);
  assert.equal(numberAfter(audit, /'run_ms' => (\d+)/), run.ms);
  assert.equal(numberAfter(audit, /'compile_memory_mib' => (\d+)/), rust.mib);
  assert.equal(numberAfter(audit, /'compile_memory_mib' => (\d+)/), go.mib);
  assert.equal(numberAfter(audit, /'run_memory_mib' => (\d+)/), run.mib);
});

done();
