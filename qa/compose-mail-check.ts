import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const { 'worker-mail': worker, grants, 'db-grants': dbGrants, mailpit } = compose.services;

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

test('grants runs both phases at start and db-grants does the same on demand', () => {
  const command = ['sh', '/usr/local/bin/apply-grants.sh', '--phase', 'all', '--host', 'mysql'];
  assert.equal(grants?.profiles, undefined);
  assert.deepEqual(grants?.entrypoint, command);
  assert.equal(grants?.depends_on?.migrate?.condition, 'service_completed_successfully');
  assert.deepEqual(dbGrants?.profiles, ['ops']);
  assert.deepEqual(dbGrants?.entrypoint, command);
  assert.equal(dbGrants?.depends_on?.migrate, undefined);
});

test('a deploy starts grants too, because the smoke checks that it finished', () => {
  const up = read('backend/api/scripts/deploy.sh')
    .split('\n')
    .filter((line) => line.startsWith('docker compose up '));
  assert.equal(up.length, 1);
  assert.ok(up[0].split(' ').includes('grants'), up[0]);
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
