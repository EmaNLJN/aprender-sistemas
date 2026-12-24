import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { scenarios } from './lib/content-fixtures.ts';
import { repoRoot } from './lib/sources.ts';

const { test, done } = scenarios('compose-mail');

interface Service {
  networks?: string[];
  ports?: string[];
  volumes?: string[];
  read_only?: boolean;
  cap_drop?: string[];
  security_opt?: string[];
  mem_limit?: string;
  pids_limit?: number;
  restart?: string;
  dns?: string[];
  stop_grace_period?: string;
  environment?: Record<string, string>;
  command?: string[];
  entrypoint?: string[];
  image?: string;
  depends_on?: Record<string, { condition: string }>;
  profiles?: string[];
}

interface Compose {
  services: Record<string, Service>;
  networks: Record<string, { internal?: boolean } | null>;
  'x-laravel-base-env': Record<string, string>;
  'x-laravel-env': Record<string, string>;
}

function read(file: string): string {
  return readFileSync(path.join(repoRoot, file), 'utf8');
}

function numberAfter(source: string, pattern: RegExp): number {
  const match = pattern.exec(source);
  assert.ok(match, `${String(pattern)} did not match`);
  return Number(match[1]);
}

const source = read('docker/compose.yaml');
const compose = parse(source, { merge: true }) as Compose;
const {
  'worker-mail': worker,
  grants,
  'grants-users': grantsUsers,
  'db-grants': dbGrants,
  migrate,
  mailpit,
} = compose.services;

function defaultMembersOf(network: string): string[] {
  return Object.entries(compose.services)
    .filter(([, service]) => !service.profiles && service.networks?.includes(network))
    .map(([name]) => name)
    .sort();
}

test('only mysql and worker-mail share the mail network, and only worker-mail goes out', () => {
  assert.deepEqual(defaultMembersOf('mail'), ['mysql', 'worker-mail']);
  assert.deepEqual(defaultMembersOf('egress'), ['worker-mail']);
  assert.deepEqual(worker?.networks, ['mail', 'egress']);
  assert.equal(compose.networks.mail?.internal, true);
  assert.ok(!compose.networks.egress?.internal);
});

test('worker-mail publishes nothing and is locked down', () => {
  assert.equal(worker?.ports, undefined);
  assert.equal(worker?.read_only, true);
  assert.deepEqual(worker?.cap_drop, ['ALL']);
  assert.ok(worker?.security_opt?.includes('no-new-privileges:true'));
  assert.equal(worker?.mem_limit, '256m');
  assert.equal(worker?.pids_limit, 64);
  assert.equal(worker?.restart, 'unless-stopped');
  assert.deepEqual(worker?.dns, []);
  assert.equal(worker?.stop_grace_period, '150s');
});

test('worker-mail starts after the database, the migrations and its grants', () => {
  assert.equal(worker?.depends_on?.mysql?.condition, 'service_healthy');
  assert.equal(worker?.depends_on?.migrate?.condition, 'service_completed_successfully');
  assert.equal(worker?.depends_on?.grants?.condition, 'service_completed_successfully');
});

test('only worker-mail holds the provider credentials and it uses its own database user', () => {
  assert.equal(worker?.environment?.DB_USERNAME, 'taller_mail');
  const holders = Object.entries(compose.services)
    .filter(([, service]) =>
      ['MAIL_PASSWORD', 'MAIL_USERNAME'].some((name) => name in (service.environment ?? {})),
    )
    .map(([name]) => name);
  assert.deepEqual(holders, ['worker-mail']);
  const anchors = source.slice(0, source.indexOf('\nservices:'));
  assert.doesNotMatch(anchors, /MAIL_PASSWORD|MAIL_USERNAME/);
});

test('mail is off by default and no sender setting defaults to an empty string', () => {
  assert.equal(compose['x-laravel-env'].MAIL_REQUIRED, '${MAIL_REQUIRED:-true}');
  assert.equal(compose['x-laravel-env'].MAIL_MAILER, '${MAIL_MAILER:-log}');
  assert.equal(compose['x-laravel-env'].REGISTRATION_OPEN, '${REGISTRATION_OPEN:-false}');
  const inBase = Object.keys(compose['x-laravel-base-env']).filter((key) =>
    key.startsWith('MAIL_'),
  );
  assert.deepEqual(inBase, []);
  // env() keeps an empty string instead of the config default: an empty sender makes every mail
  // fail, the log mailer included. config/mail.php takes an empty EHLO name as the host of APP_URL.
  assert.match(worker?.environment?.MAIL_FROM_ADDRESS ?? '', /^\$\{MAIL_FROM_ADDRESS:-.+\}$/);
  assert.equal(worker?.environment?.MAIL_EHLO_DOMAIN, '${MAIL_EHLO_DOMAIN:-}');
});

const APPLY_GRANTS = ['sh', '/usr/local/bin/apply-grants.sh'];

function phase(name: string): string[] {
  return ['--phase', name, '--host', 'mysql'];
}

test('grants-users creates the accounts after MySQL and before migrate', () => {
  assert.equal(grantsUsers?.profiles, undefined);
  assert.deepEqual(grantsUsers?.entrypoint, APPLY_GRANTS);
  assert.deepEqual(grantsUsers?.command, phase('users'));
  assert.equal(grantsUsers?.depends_on?.mysql?.condition, 'service_healthy');
  assert.equal(grantsUsers?.depends_on?.migrate, undefined);
  assert.equal(migrate?.depends_on?.['grants-users']?.condition, 'service_completed_successfully');
});

test('grants applies the table phase after migrate and db-grants keeps both on demand', () => {
  assert.equal(grants?.profiles, undefined);
  assert.deepEqual(grants?.entrypoint, APPLY_GRANTS);
  assert.deepEqual(grants?.command, phase('tables'));
  assert.equal(grants?.depends_on?.migrate?.condition, 'service_completed_successfully');
  assert.deepEqual(dbGrants?.profiles, ['ops']);
  assert.deepEqual(dbGrants?.entrypoint, APPLY_GRANTS);
  assert.deepEqual(dbGrants?.command, phase('all'));
  assert.equal(dbGrants?.depends_on?.migrate, undefined);
});

test('each Laravel service logs in to MySQL with the account of its role', () => {
  const users = Object.fromEntries(
    ['php', 'scheduler', 'migrate', 'worker-runs', 'worker-mail', 'audit'].map((name) => [
      name,
      compose.services[name]?.environment?.DB_USERNAME,
    ]),
  );
  assert.deepEqual(users, {
    php: 'taller_app',
    scheduler: 'taller_app',
    migrate: 'taller_migrate',
    'worker-runs': 'taller_runs',
    'worker-mail': 'taller_mail',
    audit: 'taller_audit',
  });
  assert.equal(compose['x-laravel-base-env'].DB_USERNAME, undefined);
  assert.equal(compose['x-laravel-base-env'].DB_PASSWORD, undefined);
  assert.doesNotMatch(source, /MYSQL_PASSWORD|MYSQL_USER/);
});

test('a missing password of a role says which command writes it', () => {
  for (const name of ['APP', 'RUNS', 'MAIL', 'MIGRATE', 'BACKUP', 'AUDIT']) {
    const variable = `${name}_DB_PASSWORD`;
    assert.ok(
      source.includes(
        `\${${variable}:?falta ${variable} en .env (sh backend/api/scripts/init-env.sh)}`,
      ),
      variable,
    );
  }
});

// Runs deploy.sh with a stand-in for docker and returns the docker commands it sent.
function deployCalls(legacyUsers: string): string[] {
  const bin = mkdtempSync(path.join(tmpdir(), 'taller-fake-docker-'));
  try {
    writeFileSync(
      path.join(bin, 'docker'),
      `#!/bin/sh
echo "$*" >> "${bin}/calls"
case "$*" in
  'compose exec -T mysql '*) echo '${legacyUsers}' ;;
esac
`,
    );
    chmodSync(path.join(bin, 'docker'), 0o755);
    execFileSync('sh', [path.join(repoRoot, 'backend/api/scripts/deploy.sh')], {
      env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ''}` },
    });
    return readFileSync(path.join(bin, 'calls'), 'utf8')
      .trim()
      .split('\n')
      .map((call) => (call.startsWith('compose exec -T mysql ') ? 'count legacy user' : call));
  } finally {
    rmSync(bin, { recursive: true, force: true });
  }
}

const ALL_GRANTS = 'compose --profile ops run --rm --no-deps db-grants';
const DEPLOY_STEPS = [
  'compose build',
  'compose up -d --wait mysql',
  'compose run --rm --no-deps grants-users',
  'compose run --rm --no-deps migrate',
  ALL_GRANTS,
  // grants stays in the list: the smoke checks that it finished.
  'compose up -d --wait --no-deps mysql grants php taller scheduler executor worker-runs worker-mail',
  'count legacy user',
];

test('a deploy creates the accounts, migrates, grants and only then replaces the services', () => {
  assert.deepEqual(deployCalls('0'), DEPLOY_STEPS);
});

test('a deploy over a volume that still has the user taller removes it once its sessions end', () => {
  assert.deepEqual(deployCalls('1'), [...DEPLOY_STEPS, ALL_GRANTS]);
});

test('each timeout of the mail chain is shorter than the next', () => {
  const smtp = numberAfter(read('backend/api/config/mail.php'), /'timeout' => (\d+),/);
  const job = numberAfter(read('backend/api/app/Jobs/SendMail.php'), /#\[Timeout\((\d+)\)\]/);
  const retryAfter = numberAfter(
    read('backend/api/config/queue.php'),
    /'mail' => \[[^\]]*'retry_after' => (\d+),/,
  );
  const grace = numberAfter(worker?.stop_grace_period ?? '', /^(\d+)s$/);
  assert.ok(
    smtp < job && job < retryAfter && retryAfter < grace,
    `${smtp} ${job} ${retryAfter} ${grace}`,
  );
});

test('mailpit exists only in the dev profile, with its image pinned by digest', () => {
  assert.deepEqual(mailpit?.profiles, ['dev']);
  assert.equal(
    mailpit?.image,
    'axllent/mailpit:v1.31.4@sha256:b68349e3a014b90c5610bfb26b2ae36f3892d7b8cf25ee140c6c71c98d2fcf48',
  );
});

test('mailpit shares only egress with worker-mail and publishes its interface on the loopback', () => {
  assert.deepEqual(mailpit?.networks, ['egress']);
  assert.deepEqual(mailpit?.ports, ['127.0.0.1:${MAILPIT_PORT:-8025}:8025']);
});

done();
